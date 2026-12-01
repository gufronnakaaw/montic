import { z } from "zod"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { createPromClient, PrometheusError, type PromAuth } from "@/lib/prometheus/client"
import { decryptSecret } from "./crypto"
import { fail } from "./http"

export function databaseRequired(): Response | null {
  if (isDatabaseConfigured()) return null
  return fail(
    409,
    "database_not_configured",
    "No database is configured. Set DATABASE_URL (see .env.example) to save data sources, targets and tokens.",
  )
}

const httpUrl = z
  .string()
  .trim()
  .min(1, "URL is required")
  .refine((v) => {
    try {
      const u = new URL(v)
      return (u.protocol === "http:" || u.protocol === "https:") && Boolean(u.hostname)
    } catch {
      return false
    }
  }, "Enter an http(s) URL, e.g. https://prometheus.example.com")
  .transform((v) => v.replace(/\/+$/, ""))

export const dataSourceKind = z.enum(["prometheus", "alertmanager"])
export const authType = z.enum(["none", "basic", "bearer"])

const dsName = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._ -]*$/, "Use letters, digits, spaces, dots, dashes or underscores")

export const createDataSourceSchema = z.object({
  name: dsName,
  kind: dataSourceKind.default("prometheus"),
  url: httpUrl,
  auth_type: authType.default("none"),
  username: z.string().trim().max(256).nullish(),
  secret: z.string().max(4096).nullish(),
  is_default: z.boolean().optional(),
})

export const updateDataSourceSchema = z.object({
  name: dsName.optional(),
  kind: dataSourceKind.optional(),
  url: httpUrl.optional(),
  auth_type: authType.optional(),
  username: z.string().trim().max(256).nullish(),
  secret: z.string().max(4096).nullish(),
  is_default: z.boolean().optional(),
})

export const testDataSourceSchema = z.union([
  z.object({ id: z.string().min(1) }),
  z.object({
    kind: dataSourceKind.default("prometheus"),
    url: httpUrl,
    auth_type: authType.default("none"),
    username: z.string().nullish(),
    secret: z.string().nullish(),
    existing_id: z.string().nullish(),
  }),
])

export type TestTarget = { kind: "prometheus" | "alertmanager"; url: string; auth: PromAuth }

export function authFrom(type: "none" | "basic" | "bearer", username?: string | null, secret?: string | null): PromAuth {
  if (type === "basic") return { type: "basic", username: username ?? "", password: secret ?? "" }
  if (type === "bearer") return { type: "bearer", token: secret ?? "" }
  return { type: "none" }
}

type Row = {
  kind: "prometheus" | "alertmanager"
  url: string
  auth_type: "none" | "basic" | "bearer"
  username: string | null
  secret: string | null
}

export function testTargetFromRow(row: Row): TestTarget {
  const secret = row.secret ? decryptSecret(row.secret) : null
  return { kind: row.kind, url: row.url, auth: authFrom(row.auth_type, row.username, secret) }
}

export async function findRow(id: string) {
  if (!isDatabaseConfigured()) return null
  return getDb().dataSource.findUnique({ where: { id } })
}

export type ConnectionResult =
  | { ok: true; version: string | null; series: number | null; latency_ms: number }
  | { ok: false; error: string; latency_ms: number }

function authHeaders(auth: PromAuth): Record<string, string> {
  if (auth.type === "basic") {
    return { Authorization: `Basic ${Buffer.from(`${auth.username}:${auth.password}`).toString("base64")}` }
  }
  if (auth.type === "bearer") return { Authorization: `Bearer ${auth.token}` }
  return {}
}

export async function testConnection(t: TestTarget, opts: { light?: boolean } = {}): Promise<ConnectionResult> {
  const started = performance.now()
  const elapsed = () => Math.round(performance.now() - started)
  try {
    if (t.kind === "alertmanager") {
      const base = t.url.replace(/\/+$/, "")
      let res: Response
      try {
        res = await fetch(`${base}/api/v2/status`, {
          headers: { Accept: "application/json", ...authHeaders(t.auth) },
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        })
      } catch (err) {
        throw new PrometheusError(`Cannot reach Alertmanager at ${base}: ${err instanceof Error ? err.message : err}`)
      }
      if (!res.ok) throw new PrometheusError(`Alertmanager answered HTTP ${res.status}`, res.status)
      const body = (await res.json().catch(() => null)) as { versionInfo?: { version?: string } } | null
      if (!body) throw new PrometheusError("Unexpected response (not JSON). Is this an Alertmanager URL?")
      return { ok: true, version: body.versionInfo?.version ?? null, series: null, latency_ms: elapsed() }
    }

    const client = createPromClient({ url: t.url, auth: t.auth, timeoutMs: 8000 })
    const info = await client.buildInfo()
    const latency = elapsed()
    let series: number | null = null
    if (!opts.light) {
      const up = await client.query("count(up)").catch(() => null)
      series = up?.[0] ? Number(up[0].value[1]) : up ? 0 : null
    }
    return { ok: true, version: info.version ?? null, series, latency_ms: latency }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return { ok: false, error: friendlyError(message), latency_ms: elapsed() }
  }
}

function friendlyError(message: string) {
  if (/HTTP 401|unauthori/i.test(message)) return `Authentication failed (${message})`
  if (/fetch failed$/.test(message)) {
    return `${message} (host not found, connection refused or TLS error). Check the URL and that montic's server can reach it.`
  }
  if (/HTTP 404/.test(message)) return `Not found (${message}). Check the URL: it should be the server root, without /api/v1.`
  return message
}
