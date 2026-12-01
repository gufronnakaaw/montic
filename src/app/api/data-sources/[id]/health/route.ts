import { findRow, testConnection, testTargetFromRow, type ConnectionResult } from "@/lib/server/data-source-admin"
import { ENV_DATA_SOURCE_ID, resolvePrometheus } from "@/lib/server/data-sources"
import { fail, handle, ok } from "@/lib/server/http"

export type HealthResponse = ConnectionResult & { checked_at: string }

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  let result: ConnectionResult
  if (id === ENV_DATA_SOURCE_ID) {
    const resolved = await resolvePrometheus(ENV_DATA_SOURCE_ID)
    if (!resolved || resolved.ds.source !== "env") return fail(404, "not_found", "Data source not found")
    const started = performance.now()
    try {
      const info = await resolved.client.buildInfo()
      result = { ok: true, version: info.version, series: null, latency_ms: Math.round(performance.now() - started) }
    } catch (err) {
      result = {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        latency_ms: Math.round(performance.now() - started),
      }
    }
  } else {
    const row = await findRow(id)
    if (!row) return fail(404, "not_found", "Data source not found")
    result = await testConnection(testTargetFromRow(row), { light: true })
  }
  return ok<HealthResponse>({ ...result, checked_at: new Date().toISOString() })
})
