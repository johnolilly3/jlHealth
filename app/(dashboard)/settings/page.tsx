import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import SettingsView from "@/components/settings/SettingsView";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as { id: string }).id;

  const integrations = await prisma.integration.findMany({
    where: { userId },
  });

  const withings = integrations.find((i) => i.provider === "withings");
  const oura = integrations.find((i) => i.provider === "oura");

  return (
    <SettingsView
      withingsConnected={!!withings}
      withingsLastSync={withings?.lastSynced ?? null}
      ouraConnected={!!oura}
      ouraLastSync={oura?.lastSynced ?? null}
    />
  );
}
