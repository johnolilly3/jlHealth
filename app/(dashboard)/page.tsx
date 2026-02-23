import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDate, formatWeight, formatMinutes } from "@/lib/utils";
import DashboardOverview from "@/components/dashboard/DashboardOverview";

async function getDashboardData(userId: string) {
  const [
    latestBody,
    latestSleep,
    latestActivity,
    recentLabPanels,
    bodyTrend,
    sleepTrend,
    recentDocuments,
  ] = await Promise.all([
    // Latest body metrics
    prisma.bodyMetric.findFirst({
      where: { userId },
      orderBy: { date: "desc" },
    }),
    // Latest sleep
    prisma.sleepRecord.findFirst({
      where: { userId },
      orderBy: { date: "desc" },
    }),
    // Latest activity
    prisma.activityRecord.findFirst({
      where: { userId },
      orderBy: { date: "desc" },
    }),
    // Recent lab panels with tests
    prisma.labPanel.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 5,
      include: { tests: true },
    }),
    // 90-day weight trend
    prisma.bodyMetric.findMany({
      where: {
        userId,
        date: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
        weight: { not: null },
      },
      orderBy: { date: "asc" },
      select: { date: true, weight: true, fatPercent: true },
    }),
    // 30-day sleep trend
    prisma.sleepRecord.findMany({
      where: {
        userId,
        date: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      orderBy: { date: "asc" },
      select: { date: true, totalSleep: true, score: true, hrv: true },
    }),
    // Recent documents
    prisma.document.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 5,
    }),
  ]);

  return {
    latestBody,
    latestSleep,
    latestActivity,
    recentLabPanels,
    bodyTrend,
    sleepTrend,
    recentDocuments,
  };
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const userId = (session.user as { id: string }).id;
  const data = await getDashboardData(userId);

  return <DashboardOverview data={data} />;
}
