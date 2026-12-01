import { ENV_DATA_SOURCE_ID, resolvePrometheus } from "@/lib/server/data-sources"
import {
  authFrom,
  findRow,
  testConnection,
  testDataSourceSchema,
  testTargetFromRow,
  type ConnectionResult,
  type TestTarget,
} from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, testDataSourceSchema)
  let target: TestTarget

  if ("id" in body) {
    if (body.id === ENV_DATA_SOURCE_ID) {
      const resolved = await resolvePrometheus(ENV_DATA_SOURCE_ID)
      if (!resolved || resolved.ds.source !== "env") return fail(404, "not_found", "Data source not found")
      const started = performance.now()
      let result: ConnectionResult
      try {
        const info = await resolved.client.buildInfo()
        const up = await resolved.client.query("count(up)").catch(() => null)
        result = {
          ok: true,
          version: info.version,
          series: up?.[0] ? Number(up[0].value[1]) : 0,
          latency_ms: Math.round(performance.now() - started),
        }
      } catch (err) {
        result = { ok: false, error: err instanceof Error ? err.message : String(err), latency_ms: 0 }
      }
      return ok(result)
    }
    const row = await findRow(body.id)
    if (!row) return fail(404, "not_found", "Data source not found")
    target = testTargetFromRow(row)
  } else {
    let secret = body.secret || null
    let username = body.username ?? null
    if (!secret && body.existing_id && body.auth_type !== "none") {
      const row = await findRow(body.existing_id)
      if (row && row.auth_type === body.auth_type) {
        const stored = testTargetFromRow(row).auth
        if (stored.type === "basic") {
          secret = stored.password
          username ??= stored.username
        } else if (stored.type === "bearer") secret = stored.token
      }
    }
    target = { kind: body.kind, url: body.url, auth: authFrom(body.auth_type, username, secret) }
  }

  return ok(await testConnection(target))
})
