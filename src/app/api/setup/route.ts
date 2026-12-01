import { NextResponse } from "next/server"
import { z } from "zod"

import { getDb } from "@/lib/db"
import { DEMO_PROMETHEUS } from "@/lib/demo"
import { attachSession, passwordSchema, usernameSchema } from "@/lib/server/auth"
import { encryptOptional } from "@/lib/server/crypto"
import { authType, createDataSourceSchema, databaseRequired } from "@/lib/server/data-source-admin"
import { listDataSources } from "@/lib/server/data-sources"
import { hashPassword } from "@/lib/server/password"
import { fail, handle, readJson } from "@/lib/server/http"
import { isSessionSecretConfigured } from "@/lib/session"

const setupSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  data_source: z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("demo") }),
    z.object({ mode: z.literal("existing") }),
    z.object({
      mode: z.literal("custom"),
      name: createDataSourceSchema.shape.name,
      url: createDataSourceSchema.shape.url,
      auth_type: authType.default("none"),
      username: z.string().trim().max(256).nullish(),
      secret: z.string().max(4096).nullish(),
    }),
  ]),
})

const SETUP_LOCK = 7_314_250_001

export const POST = handle(async (req: Request) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  if (!isSessionSecretConfigured()) {
    return fail(409, "secret_not_configured", "Set MONTIC_SECRET_KEY (see .env.example) and restart montic.")
  }

  const body = await readJson(req, setupSchema)
  const ds = body.data_source

  if (ds.mode === "existing" && (await listDataSources()).length === 0) {
    return fail(400, "invalid_request", "There is no existing data source to keep. Pick the demo or add your own.")
  }
  if (ds.mode === "custom") {
    if (ds.auth_type === "basic" && !ds.username) return fail(400, "invalid_request", "Username is required")
    if (ds.auth_type !== "none" && !ds.secret) return fail(400, "invalid_request", "Password or token is required")
  }

  const password_hash = await hashPassword(body.password)
  const db = getDb()

  const user = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK})`
    if ((await tx.user.count()) > 0) return null

    const created = await tx.user.create({
      data: { username: body.username, password_hash, last_login_at: new Date() },
      select: { id: true, username: true },
    })

    if (ds.mode !== "existing") {
      const data =
        ds.mode === "demo"
          ? { name: DEMO_PROMETHEUS.name, url: DEMO_PROMETHEUS.url, auth_type: "none" as const, username: null, secret: null }
          : {
              name: ds.name,
              url: ds.url,
              auth_type: ds.auth_type,
              username: ds.auth_type === "basic" ? (ds.username ?? null) : null,
              secret: ds.auth_type === "none" ? null : encryptOptional(ds.secret),
            }
      await tx.dataSource.updateMany({ data: { is_default: false } })
      await tx.dataSource.upsert({
        where: { name: data.name },
        create: { ...data, kind: "prometheus", is_default: true },
        update: { ...data, kind: "prometheus", is_default: true },
      })
    }

    return created
  })

  if (!user) return fail(409, "already_set_up", "montic is already set up. Sign in instead.")

  return attachSession(NextResponse.json({ user }, { status: 201 }), req, user.id)
})
