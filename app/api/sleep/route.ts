import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const records = await prisma.sleepRecord.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 90,
  });

  return NextResponse.json(records);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const body = await req.json();
    const date = new Date(body.date);
    const source = body.source || "manual";

    const record = await prisma.sleepRecord.upsert({
      where: { userId_date_source: { userId, date, source } },
      update: {
        totalSleep: body.totalSleep ?? undefined,
        remSleep: body.remSleep ?? undefined,
        deepSleep: body.deepSleep ?? undefined,
        lightSleep: body.lightSleep ?? undefined,
        awake: body.awake ?? undefined,
        efficiency: body.efficiency ?? undefined,
        hrv: body.hrv ?? undefined,
        score: body.score ?? undefined,
        hrAvg: body.hrAvg ?? undefined,
      },
      create: {
        userId,
        date,
        source,
        totalSleep: body.totalSleep ?? null,
        remSleep: body.remSleep ?? null,
        deepSleep: body.deepSleep ?? null,
        lightSleep: body.lightSleep ?? null,
        awake: body.awake ?? null,
        efficiency: body.efficiency ?? null,
        hrv: body.hrv ?? null,
        score: body.score ?? null,
        hrAvg: body.hrAvg ?? null,
      },
    });

    return NextResponse.json(record, { status: 201 });
  } catch (err) {
    console.error("Sleep record error:", err);
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  }
}
