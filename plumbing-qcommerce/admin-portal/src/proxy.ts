import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/finance",
  "/operations",
  "/marketing",
  "/support",
  "/admins",
  "/roles",
  "/settings-placeholder",
];

/**
 * Server-side Next.js 16 proxy applying strict security headers across all admin routes
 * and enforcing session-cookie gating when `fixkart_admin_session` cookie mode is active.
 * Note: Client-side PortalGate remains active while sessionStorage token auth is phased out.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response = NextResponse.next();

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");

  const enforceCookieAuth = process.env.ADMIN_ENFORCE_COOKIE_AUTH === "true";
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (enforceCookieAuth && isProtected) {
    const sessionCookie = request.cookies.get("fixkart_admin_session")?.value;
    if (!sessionCookie) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
