import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  fetchOuraSleep,
  fetchOuraDailyActivity,
  fetchOuraReadiness,
  refreshOuraToken,
} from "@/lib/integrations/oura";
import { format, subDays } from "date-fns";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const integration = await prisma.integration.findUnique({
    where: { userId_provider: { userId, provider: "oura" } },
  });

  if (!integration) {
    return NextResponse.json({ error: "Oura not connected" }, { status: 400 });
  }

  // Refresh if expired
  let accessToken = integration.accessToken;
  if (integration.tokenExpiry && integration.tokenExpiry < new Date() && integration.refreshToken) {
    try {
      const refreshed = await refreshOuraToken(integration.refreshToken);
      accessToken = refreshed.accessToken;
      await prisma.integration.update({
        where: { id: integration.id },
        data: {
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken,
          tokenExpiry: refreshed.expiresAt,
        },
      });
    } catch {
      return NextResponse.json({ error: "Token refresh failed. Please reconnect Oura." }, { status: 401 });
    }
  }

  const startDate = integration.lastSynced
    ? format(subDays(integration.lastSynced, 1), "yyyy-MM-dd")
    : format(subDays(new Date(), 365), "yyyy-MM-dd");
  const endDate = format(new Date(), "yyyy-MM-dd");

  const [sleepData, activityData, readinessData] = await Promise.all([
    fetchOuraSleep(accessToken, startDate, endDate),
    fetchOuraDailyActivity(accessToken, startDate, endDate),
    fetchOuraReadiness(accessToken, startDate, endDate),
  ]);

  // Build readiness map for HRV
  const readinessMap = new Map(readinessData.map((r) => [r.day, r]));
  const activityMap = new Map(activityData.map((a) => [a.day, a]));

  let synced = 0;

  // Upsert sleep records
  for (const s of sleepData) {
    const date = new Date(s.date);
    await prisma.sleepRecord.upsert({
      where: { userId_date_source: { userId, date, source: "oura" } },
      update: {
        totalSleep: s.total_sleep_duration ? Math.round(s.total_sleep_duration / 60) : null,
        remSleep: s.rem_sleep_duration ? Math.round(s.rem_sleep_duration / 60) : null,
        deepSleep: s.deep_sleep_duration ? Math.round(s.deep_sleep_duration / 60) : null,
        lightSleep: s.light_sleep_duration ? Math.round(s.light_sleep_duration / 60) : null,
        awake: s.awake_time ? Math.round(s.awake_time / 60) : null,
        efficiency: s.efficiency ?? null,
        hrAvg: s.average_heart_rate ? Math.round(s.average_heart_rate) : null,
        hrMin: s.lowest_heart_rate ?? null,
        hrv: s.average_hrv ?? null,
        respRate: s.respiratory_rate ?? null,
        score: null, // score is in daily_sleep endpoint
      },
      create: {
        userId,
        date,
        source: "oura",
        totalSleep: s.total_sleep_duration ? Math.round(s.total_sleep_duration / 60) : null,
        remSleep: s.rem_sleep_duration ? Math.round(s.rem_sleep_duration / 60) : null,
        deepSleep: s.deep_sleep_duration ? Math.round(s.deep_sleep_duration / 60) : null,
        lightSleep: s.light_sleep_duration ? Math.round(s.light_sleep_duration / 60) : null,
        awake: s.awake_time ? Math.round(s.awake_time / 60) : null,
        efficiency: s.efficiency ?? null,
        hrAvg: s.average_heart_rate ? Math.round(s.average_heart_rate) : null,
        hrMin: s.lowest_heart_rate ?? null,
        hrv: s.average_hrv ?? null,
        respRate: s.respiratory_rate ?? null,
      },
    });
    synced++;
  }

  // Upsert activity records
  for (const a of activityData) {
    const date = new Date(a.day);
    const readiness = readinessMap.get(a.day);

    await prisma.activityRecord.upsert({
      where: { userId_date_source: { userId, date, source: "oura" } },
      update: {
        steps: a.steps ?? null,
        activeCalories: a.active_calories ?? null,
        totalCalories: a.total_calories ?? null,
        readinessScore: readiness?.score ?? null,
        restingHr: readiness?.resting_heart_rate ? Math.round(readiness.resting_heart_rate) : null,
        hrv: readiness?.hrv_balance_score ?? null,
      },
      create: {
        userId,
        date,
        source: "oura",
        steps: a.steps ?? null,
        activeCalories: a.active_calories ?? null,
        totalCalories: a.total_calories ?? null,
        readinessScore: readiness?.score ?? null,
        restingHr: readiness?.resting_heart_rate ? Math.round(readiness.resting_heart_rate) : null,
        hrv: readiness?.hrv_balance_score ?? null,
      },
    });
  }

  await prisma.integration.update({
    where: { id: integration.id },
    data: { lastSynced: new Date() },
  });

  return NextResponse.json({ synced });
}
