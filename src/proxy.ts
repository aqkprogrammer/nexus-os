import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/** A quick redirect only. The API routes check the session properly before returning any data. */
export function proxy(req: NextRequest) {
  if (getSessionCookie(req)) return NextResponse.next();
  // The home address is the landing page for visitors, and the dashboard once they're signed in.
  if (req.nextUrl.pathname === "/") return NextResponse.rewrite(new URL("/welcome", req.url));
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/((?!api|login|welcome|reset-password|spaces/join|_next|.*\\..*).*)"],
};
