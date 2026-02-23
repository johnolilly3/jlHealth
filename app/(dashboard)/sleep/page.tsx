import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import SleepView from "@/components/sleep/SleepView";

export default async function SleepPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as { id: string }).id;

  const [records, ouraConnected] = await Promise.all([
    prisma.sleepRecord.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: 90,
    }),
    prisma.integration.findFirst({ where: { userId, provider: "oura" } }),
  ]);

  return <SleepView records={records} ouraConnected={!!ouraConnected} />;
}
