import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { put } from "@vercel/blob";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const docs = await prisma.document.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    include: { labPanels: { select: { id: true, name: true } } },
  });

  return NextResponse.json(docs);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Upload to Vercel Blob
    const blob = await put(`health-docs/${userId}/${Date.now()}-${file.name}`, file, {
      access: "public",
      contentType: file.type,
    });

    // Determine document type
    const name = file.name.toLowerCase();
    let type = "other";
    if (name.includes("lab") || name.includes("blood") || name.includes("metabolic") ||
        name.includes("cbc") || name.includes("lipid") || name.includes("thyroid")) {
      type = "lab_report";
    } else if (name.includes("sleep") || name.includes("polysomnography") || name.includes("psg")) {
      type = "sleep_study";
    }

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

    return NextResponse.json(doc, { status: 201 });
  } catch (err) {
    console.error("Document upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
