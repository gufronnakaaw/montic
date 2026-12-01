import { cookies } from "next/headers"
import type { NextResponse } from "next/server"
import { z } from "zod"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "@/lib/session"

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters")
  .max(32, "Username must be at most 32 characters")
  .regex(/^[a-z0-9][a-z0-9._-]*$/, "Use lowercase letters, digits, dots, dashes or underscores")

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(256, "Password must be at most 256 characters")

export type CurrentUser = { id: string; username: string }

export async function hasUsers(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false
  return (await getDb().user.count()) > 0
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value)
  if (!session || !isDatabaseConfigured()) return null
  return getDb().user.findUnique({ where: { id: session.uid }, select: { id: true, username: true } })
}

function isHttps(req: Request) {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim()
  return (proto ?? new URL(req.url).protocol.replace(":", "")) === "https"
}

export async function attachSession(res: NextResponse, req: Request, userId: string) {
  res.cookies.set(SESSION_COOKIE, await signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(req),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
  return res
}

export function clearSession(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 })
  return res
}
