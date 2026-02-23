import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const metrics = await prisma.bodyMetric.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 365,
  });

  return NextResponse.json(metrics);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const body = await req.json();
    const date = new Date(body.date);

    const metric = await prisma.bodyMetric.upsert({
      where: { userId_date: { userId, date } },
      update: {
        weight: body.weight ?? undefined,
        bmi: body.bmi ?? undefined,
        fatMass: body.fatMass ?? undefined,
        fatPercent: body.fatPercent ?? undefined,
        muscleMass: body.muscleMass ?? undefined,
        boneMass: body.boneMass ?? undefined,
        waterPercent: body.waterPercent ?? undefined,
        visceralFat: body.visceralFat ?? undefined,
        source: body.source ?? "manual",
      },
      create: {
        userId,
        date,
        weight: body.weight ?? null,
        bmi: body.bmi ?? null,
        fatMass: body.fatMass ?? null,
        fatPercent: body.fatPercent ?? null,
        muscleMass: body.muscleMass ?? null,
        boneMass: body.boneMass ?? null,
        waterPercent: body.waterPercent ?? null,
        visceralFat: body.visceralFat ?? null,
        source: body.source ?? "manual",
      },
    });

    return NextResponse.json(metric, { status: 201 });
  } catch (err) {
    console.error("Body metric error:", err);
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  }
}
