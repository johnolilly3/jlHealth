export { default } from "next-auth/middleware";

export const config = {
  matcher: ["/dashboard/:path*", "/labs/:path*", "/body/:path*", "/sleep/:path*", "/documents/:path*", "/settings/:path*"],
};
