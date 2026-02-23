import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getWithingsAuthUrl } from "@/lib/integrations/withings";
import { prisma } from "@/lib/db";
import crypto from "crypto";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const state = crypto.randomBytes(16).toString("hex");
  const url = getWithingsAuthUrl(state);

  return NextResponse.json({ url });
}

export async function DELETE() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = (session.user as { id: string }).id;

  await prisma.integration.deleteMany({
    where: { userId, provider: "withings" },
  });

  return NextResponse.json({ success: true });
}
