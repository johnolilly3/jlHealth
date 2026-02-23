import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLabStatus } from "@/lib/utils";
import { z } from "zod";

const CreatePanelSchema = z.object({
  name: z.string().min(1),
  date: z.string(),
  labName: z.string().optional(),
  notes: z.string().optional(),
  documentId: z.string().optional(),
  tests: z.array(
    z.object({
      name: z.string().min(1),
      value: z.number(),
      unit: z.string(),
      refMin: z.number().optional().nullable(),
      refMax: z.number().optional().nullable(),
      category: z.string().optional().nullable(),
    })
  ),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const panels = await prisma.labPanel.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    include: { tests: true },
  });

  return NextResponse.json(panels);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const body = await req.json();
    const data = CreatePanelSchema.parse(body);

    const panel = await prisma.labPanel.create({
      data: {
        userId,
        name: data.name,
        date: new Date(data.date),
        labName: data.labName,
        notes: data.notes,
        documentId: data.documentId,
        tests: {
          create: data.tests.map((t) => ({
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
      include: { tests: true },
    });

    return NextResponse.json(panel, { status: 201 });
  } catch (err) {
    console.error("Create lab panel error:", err);
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  }
}
