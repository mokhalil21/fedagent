import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Routes that bypass auth: login page, login API, static assets, favicon.
const PUBLIC_PATHS = ["/login", "/api/login"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always allow login + static + internal routes
  if (
    PUBLIC_PATHS.includes(pathname) ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get("fedregs_auth")?.value;
  const expected = process.env.APP_PASSWORD ?? "";

  if (!expected) {
    // Fail closed — if no APP_PASSWORD configured, deny everything.
    return NextResponse.json(
      { error: "Server misconfigured: APP_PASSWORD not set" },
      { status: 500 },
    );
  }

  if (cookie === expected) {
    return NextResponse.next();
  }

  // Unauthenticated:
  //   - API routes → 401 JSON
  //   - Pages     → redirect to /login
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("from", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  // Match all paths except Next.js internals + static assets
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
