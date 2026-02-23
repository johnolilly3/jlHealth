import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import LabsView from "@/components/labs/LabsView";

export default async function LabsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as { id: string }).id;

  const panels = await prisma.labPanel.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    include: {
      tests: { orderBy: { category: "asc" } },
      document: { select: { id: true, name: true, fileUrl: true } },
    },
  });

  return <LabsView panels={panels} />;
}
