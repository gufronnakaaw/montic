import { NextResponse, type NextRequest } from "next/server"

import { SESSION_COOKIE, verifySession } from "@/lib/session"

const PUBLIC_PAGES = ["/login", "/setup"]
const PUBLIC_API = ["/api/setup", "/api/setup/test", "/api/auth/login", "/api/auth/logout"]

function isPublic(pathname: string) {
  if (PUBLIC_PAGES.includes(pathname) || PUBLIC_API.includes(pathname)) return true
  return pathname === "/mcp" || pathname.startsWith("/api/sd/")
}

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  if (isPublic(pathname)) return NextResponse.next()

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value)
  if (session) return NextResponse.next()

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: { code: "unauthorized", message: "Sign in to continue" } }, { status: 401 })
  }

  const url = req.nextUrl.clone()
  url.pathname = "/login"
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)"],
}
