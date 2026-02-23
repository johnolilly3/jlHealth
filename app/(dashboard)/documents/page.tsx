import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import DocumentsView from "@/components/documents/DocumentsView";

export default async function DocumentsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const userId = (session.user as { id: string }).id;

  const documents = await prisma.document.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    include: {
      labPanels: { select: { id: true, name: true, tests: { select: { id: true } } } },
    },
  });

  return <DocumentsView documents={documents} />;
}
