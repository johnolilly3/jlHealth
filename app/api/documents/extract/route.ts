import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { put } from "@vercel/blob";
import { extractLabsFromDocument } from "@/lib/anthropic";
import { getLabStatus } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const contentType = req.headers.get("content-type") || "";
    let documentId: string | null = null;
    let base64Data: string;
    let mimeType: string;
    let fileName: string;

    if (contentType.includes("multipart/form-data")) {
      // Upload + extract in one step
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

      // Upload to Vercel Blob first
      const blob = await put(`health-docs/${userId}/${Date.now()}-${file.name}`, file, {
        access: "public",
        contentType: file.type,
      });

      // Detect type
      const name = file.name.toLowerCase();
      let type = "other";
      if (name.includes("lab") || name.includes("blood") || name.includes("metabolic")) type = "lab_report";
      else if (name.includes("sleep")) type = "sleep_study";

      const doc = await prisma.document.create({
        data: {
          userId,
          name: file.name,
          type,
          fileUrl: blob.url,
          fileSize: file.size,
          mimeType: file.type,
        },
      });
      documentId = doc.id;

      const arrayBuffer = await file.arrayBuffer();
      base64Data = Buffer.from(arrayBuffer).toString("base64");
      mimeType = file.type;
      fileName = file.name;
    } else {
      // Extract from existing document by ID
      const body = await req.json();
      documentId = body.documentId;
      if (!documentId) return NextResponse.json({ error: "documentId required" }, { status: 400 });

      const doc = await prisma.document.findUnique({ where: { id: documentId, userId } });
      if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

      // Fetch the file from blob storage
      const fileRes = await fetch(doc.fileUrl);
      if (!fileRes.ok) throw new Error("Failed to fetch document from storage");

      const arrayBuffer = await fileRes.arrayBuffer();
      base64Data = Buffer.from(arrayBuffer).toString("base64");
      mimeType = doc.mimeType || "application/octet-stream";
      fileName = doc.name;
    }

    // Extract with Claude
    const panels = await extractLabsFromDocument(base64Data, mimeType);

    if (!panels || panels.length === 0) {
      return NextResponse.json({
        error: "No lab results found in document. Please ensure it's a lab report.",
      }, { status: 422 });
    }

    // Save panels and tests
    let totalTests = 0;
    for (const panel of panels) {
      await prisma.labPanel.create({
        data: {
          userId,
          documentId: documentId!,
          name: panel.panelName || fileName,
          date: panel.date ? new Date(panel.date) : new Date(),
          labName: panel.labName ?? null,
          tests: {
            create: panel.tests.map((t) => ({
              name: t.name,
              value: t.value,
              unit: t.unit,
              refMin: t.refMin ?? null,
              refMax: t.refMax ?? null,
              category: t.category ?? null,
              status: getLabStatus(t.value, t.refMin, t.refMax),
            })),
          },
        },
      });
      totalTests += panel.tests.length;
    }

    // Mark document as extracted
    await prisma.document.update({
      where: { id: documentId! },
      data: { aiExtracted: true },
    });

    return NextResponse.json({
      success: true,
      panelsExtracted: panels.length,
      testsExtracted: totalTests,
    });
  } catch (err) {
    console.error("Extraction error:", err);
    const message = err instanceof Error ? err.message : "Extraction failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
