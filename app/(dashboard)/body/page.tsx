import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import BodyView from "@/components/body/BodyView";

export default async function BodyPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as { id: string }).id;

  const metrics = await prisma.bodyMetric.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 365,
  });

  const withingsConnected = !!(await prisma.integration.findFirst({
    where: { userId, provider: "withings" },
  }));

  return <BodyView metrics={metrics} withingsConnected={withingsConnected} />;
}
