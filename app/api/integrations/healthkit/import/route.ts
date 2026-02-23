import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseHealthKitXML, aggregateSleepRecords } from "@/lib/integrations/healthkit";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
    if (!file.name.endsWith(".xml")) {
      return NextResponse.json({ error: "Please upload the export.xml file" }, { status: 400 });
    }

    const xmlContent = await file.text();
    const data = parseHealthKitXML(xmlContent);

    let weightImported = 0;
    let sleepImported = 0;
    let activityImported = 0;

    // Import weight measurements
    for (const m of data.bodyMetrics) {
      if (!m.weight) continue;
      const date = new Date(m.date.toISOString().split("T")[0]);
      try {
        await prisma.bodyMetric.upsert({
          where: { userId_date: { userId, date } },
          update: { weight: m.weight },
          create: {
            userId,
            date,
            weight: m.weight,
            source: "healthkit",
          },
        });
        weightImported++;
      } catch {
        // Skip duplicates
      }
    }

    // Aggregate and import sleep records
    const sleepSummaries = aggregateSleepRecords(data.sleepRecords);
    for (const s of sleepSummaries) {
      const date = new Date(s.date.toISOString().split("T")[0]);
      try {
        await prisma.sleepRecord.upsert({
          where: { userId_date_source: { userId, date, source: "healthkit" } },
          update: {
            totalSleep: s.totalSleep,
            bedtime: s.bedtime,
            wakeTime: s.wakeTime,
          },
          create: {
            userId,
            date,
            source: "healthkit",
            totalSleep: s.totalSleep,
            bedtime: s.bedtime,
            wakeTime: s.wakeTime,
          },
        });
        sleepImported++;
      } catch {
        // Skip duplicates
      }
    }

    // Import activity records
    for (const a of data.activityRecords) {
      const date = new Date(a.date.toISOString().split("T")[0]);
      try {
        await prisma.activityRecord.upsert({
          where: { userId_date_source: { userId, date, source: "healthkit" } },
          update: {
            steps: a.steps ?? undefined,
            activeCalories: a.activeCalories ?? undefined,
            hrv: a.hrv ?? undefined,
          },
          create: {
            userId,
            date,
            source: "healthkit",
            steps: a.steps ?? null,
            activeCalories: a.activeCalories ?? null,
            hrv: a.hrv ?? null,
          },
        });
        activityImported++;
      } catch {
        // Skip duplicates
      }
    }

    return NextResponse.json({
      success: true,
      weight: weightImported,
      sleep: sleepImported,
      activity: activityImported,
    });
  } catch (err) {
    console.error("HealthKit import error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed" },
      { status: 500 }
    );
  }
}
