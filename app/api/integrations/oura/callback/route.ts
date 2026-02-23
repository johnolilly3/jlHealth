import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { exchangeOuraCode } from "@/lib/integrations/oura";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  const userId = (session.user as { id: string }).id;

  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(new URL("/settings?error=oura_denied", req.url));
  }

  try {
    const tokens = await exchangeOuraCode(code);

    await prisma.integration.upsert({
      where: { userId_provider: { userId, provider: "oura" } },
      update: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.expiresAt,
      },
      create: {
        userId,
        provider: "oura",
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.expiresAt,
      },
    });

    return NextResponse.redirect(new URL("/settings?connected=oura", req.url));
  } catch (err) {
    console.error("Oura callback error:", err);
    return NextResponse.redirect(new URL("/settings?error=oura_failed", req.url));
  }
}
