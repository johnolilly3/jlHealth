import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { del } from "@vercel/blob";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  const doc = await prisma.document.findUnique({
    where: { id: params.id, userId },
  });

  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    // Delete from blob storage
    if (doc.fileUrl) {
      await del(doc.fileUrl);
    }
  } catch {
    // Continue even if blob deletion fails
  }

  // Cascade deletes lab panels linked to this document
  await prisma.document.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}
