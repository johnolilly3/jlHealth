import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { exchangeWithingsCode } from "@/lib/integrations/withings";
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
    return NextResponse.redirect(new URL("/settings?error=withings_denied", req.url));
  }

  try {
    const tokens = await exchangeWithingsCode(code);

    await prisma.integration.upsert({
      where: { userId_provider: { userId, provider: "withings" } },
      update: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.expiresAt,
        providerUserId: tokens.userId,
      },
      create: {
        userId,
        provider: "withings",
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        tokenExpiry: tokens.expiresAt,
        providerUserId: tokens.userId,
      },
    });

    return NextResponse.redirect(new URL("/settings?connected=withings", req.url));
  } catch (err) {
    console.error("Withings callback error:", err);
    return NextResponse.redirect(new URL("/settings?error=withings_failed", req.url));
  }
}
