import { NextResponse } from "next/server"
import { z } from "zod"

import { getDb } from "@/lib/db"
import { attachSession } from "@/lib/server/auth"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { burnPasswordCheck, verifyPassword } from "@/lib/server/password"
import { fail, handle, readJson } from "@/lib/server/http"

const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, "Username is required").max(64),
  password: z.string().min(1, "Password is required").max(256),
})

export const POST = handle(async (req: Request) => {
  const blocked = databaseRequired()
  if (blocked) return blocked

  const body = await readJson(req, loginSchema)
  const db = getDb()
  const user = await db.user.findUnique({ where: { username: body.username } })

  if (!user) {
    await burnPasswordCheck(body.password)
    return fail(401, "invalid_credentials", "Incorrect username or password")
  }
  if (!(await verifyPassword(body.password, user.password_hash))) {
    return fail(401, "invalid_credentials", "Incorrect username or password")
  }

  await db.user.update({ where: { id: user.id }, data: { last_login_at: new Date() } })
  return attachSession(NextResponse.json({ user: { id: user.id, username: user.username } }), req, user.id)
})
