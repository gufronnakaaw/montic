import { connection } from "next/server"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { encryptOptional } from "@/lib/server/crypto"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"
import { createTargetsSchema, resolveTargetDataSource, toTargetDTO, type ManagedTargetDTO } from "@/lib/server/targets"

export type ManagedTargetsResponse = { targets: ManagedTargetDTO[]; database_configured: boolean }

export const GET = handle(async (req: Request) => {
  await connection()
  if (!isDatabaseConfigured()) return ok<ManagedTargetsResponse>({ targets: [], database_configured: false })
  const sp = new URL(req.url).searchParams
  const job = sp.get("job")
  const ds = sp.get("ds")
  const rows = await getDb().target.findMany({
    where: { ...(job ? { job } : {}), ...(ds ? { data_source_id: ds } : {}) },
    orderBy: [{ job: "asc" }, { created_at: "asc" }],
  })
  return ok<ManagedTargetsResponse>({ targets: rows.map(toTargetDTO), database_configured: true })
})

export const POST = handle(async (req: Request) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const body = await readJson(req, createTargetsSchema)
  const db = getDb()

  const ds = await resolveTargetDataSource(body.data_source_id)
  if (!ds) {
    return body.data_source_id
      ? fail(404, "not_found", "Data source not found")
      : fail(409, "no_data_source", "Add a Prometheus data source before adding targets")
  }

  const addresses = [
    ...new Set([...(body.address ? [body.address] : []), ...(body.addresses ?? [])].map((a) => a.trim())),
  ]
  const existing = await db.target.findMany({
    where: { data_source_id: ds.id, job: body.job, address: { in: addresses } },
    select: { address: true },
  })
  if (existing.length) {
    return fail(
      409,
      "duplicate_target",
      existing.length === 1
        ? `${existing[0].address} is already managed by montic in job "${body.job}"`
        : `${existing.length} addresses are already managed by montic in job "${body.job}"`,
      { duplicates: existing.map((e) => e.address) },
    )
  }

  const password = body.basic_auth_username ? encryptOptional(body.basic_auth_password) : null
  const created = await db.$transaction(
    addresses.map((address) =>
      db.target.create({
        data: {
          data_source_id: ds.id,
          job: body.job,
          address,
          display_name: addresses.length === 1 ? body.display_name || null : null,
          scheme: body.scheme,
          metrics_path: body.metrics_path,
          scrape_interval: body.scrape_interval ?? null,
          scrape_timeout: body.scrape_timeout ?? null,
          module: body.module || null,
          labels: body.labels,
          tls_skip_verify: body.tls_skip_verify,
          basic_auth_username: body.basic_auth_username || null,
          basic_auth_password: password,
          enabled: body.enabled,
        },
      }),
    ),
  )
  return ok({ targets: created.map(toTargetDTO) }, { status: 201 })
})
