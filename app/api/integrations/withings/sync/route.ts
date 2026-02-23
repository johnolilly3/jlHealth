import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fetchWithingsBodyMetrics, refreshWithingsToken } from "@/lib/integrations/withings";

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const integration = await prisma.integration.findUnique({
    where: { userId_provider: { userId, provider: "withings" } },
  });

  if (!integration) {
    return NextResponse.json({ error: "Withings not connected" }, { status: 400 });
  }

  // Refresh token if expired
  let accessToken = integration.accessToken;
  if (integration.tokenExpiry && integration.tokenExpiry < new Date() && integration.refreshToken) {
    try {
      const refreshed = await refreshWithingsToken(integration.refreshToken);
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
      return NextResponse.json({ error: "Token refresh failed. Please reconnect Withings." }, { status: 401 });
    }
  }

  // Fetch last year of data
  const startDate = integration.lastSynced
    ? new Date(integration.lastSynced.getTime() - 24 * 60 * 60 * 1000) // 1 day overlap
    : new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);

  const metrics = await fetchWithingsBodyMetrics(accessToken, startDate);

  // Upsert into database
  let synced = 0;
  for (const m of metrics) {
    const date = new Date(m.date.toISOString().split("T")[0]);
    await prisma.bodyMetric.upsert({
      where: { userId_date: { userId, date } },
      update: {
        weight: m.weight ?? undefined,
        fatMass: m.fatMass ?? undefined,
        fatPercent: m.fatPercent ?? undefined,
        muscleMass: m.muscleMass ?? undefined,
        boneMass: m.boneMass ?? undefined,
        waterPercent: m.waterPercent ?? undefined,
        visceralFat: m.visceralFat ?? undefined,
        source: "withings",
      },
      create: {
        userId,
        date,
        weight: m.weight ?? null,
        fatMass: m.fatMass ?? null,
        fatPercent: m.fatPercent ?? null,
        muscleMass: m.muscleMass ?? null,
        boneMass: m.boneMass ?? null,
        waterPercent: m.waterPercent ?? null,
        visceralFat: m.visceralFat ?? null,
        source: "withings",
      },
    });
    synced++;
  }

  // Update last synced
  await prisma.integration.update({
    where: { id: integration.id },
    data: { lastSynced: new Date() },
  });

  return NextResponse.json({ synced });
}
