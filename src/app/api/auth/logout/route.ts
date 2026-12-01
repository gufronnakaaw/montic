import { NextResponse } from "next/server"

import { clearSession } from "@/lib/server/auth"

export async function POST() {
  return clearSession(NextResponse.json({ ok: true }))
}
