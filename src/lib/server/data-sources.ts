import { getDb, isDatabaseConfigured } from "@/lib/db"
import { createPromClient, type PromAuth, type PromClient } from "@/lib/prometheus/client"
import { decryptSecret } from "./crypto"

export const ENV_DATA_SOURCE_ID = "env"

export type DataSourceDTO = {
  id: string
  name: string
  kind: "prometheus" | "alertmanager"
  url: string
  auth_type: "none" | "basic" | "bearer"
  username: string | null
  has_secret: boolean
  is_default: boolean
  source: "db" | "env"
  created_at: string | null
}

export function isDemoMode() {
  return process.env.MONTIC_DEMO === "true"
}

function envDataSource(): (DataSourceDTO & { auth: PromAuth }) | null {
  const url = process.env.PROMETHEUS_URL
  if (!url) return null
  const token = process.env.PROMETHEUS_TOKEN
  const username = process.env.PROMETHEUS_USERNAME
  const password = process.env.PROMETHEUS_PASSWORD
  const auth: PromAuth = token
    ? { type: "bearer", token }
    : username
      ? { type: "basic", username, password: password ?? "" }
      : { type: "none" }
  return {
    id: ENV_DATA_SOURCE_ID,
    name: "prometheus (env)",
    kind: "prometheus",
    url,
    auth_type: auth.type,
    username: username ?? null,
    has_secret: Boolean(token || password),
    is_default: false,
    source: "env",
    created_at: null,
    auth,
  }
}

type DbRow = {
  id: string
  name: string
  kind: "prometheus" | "alertmanager"
  url: string
  auth_type: "none" | "basic" | "bearer"
  username: string | null
  secret: string | null
  is_default: boolean
  created_at: Date
}

function toDTO(row: DbRow): DataSourceDTO {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    url: row.url,
    auth_type: row.auth_type,
    username: row.username,
    has_secret: Boolean(row.secret),
    is_default: row.is_default,
    source: "db",
    created_at: row.created_at.toISOString(),
  }
}

function authFromRow(row: DbRow): PromAuth {
  const secret = row.secret ? decryptSecret(row.secret) : ""
  if (row.auth_type === "basic") return { type: "basic", username: row.username ?? "", password: secret }
  if (row.auth_type === "bearer") return { type: "bearer", token: secret }
  return { type: "none" }
}

async function dbRows(): Promise<DbRow[]> {
  if (!isDatabaseConfigured()) return []
  return getDb().dataSource.findMany({ orderBy: [{ is_default: "desc" }, { created_at: "asc" }] })
}

export async function listDataSources(): Promise<DataSourceDTO[]> {
  const rows = await dbRows()
  const env = envDataSource()
  const list = rows.map(toDTO)
  if (env) {
    const { auth: _auth, ...dto } = env
    void _auth
    list.push({ ...dto, is_default: list.length === 0 })
  }
  return list
}

export type ResolvedPrometheus = { ds: DataSourceDTO; client: PromClient }

export async function resolvePrometheus(id?: string | null): Promise<ResolvedPrometheus | null> {
  const env = envDataSource()

  if (id === ENV_DATA_SOURCE_ID && env) {
    const { auth, ...dto } = env
    return { ds: dto, client: createPromClient({ url: env.url, auth }) }
  }

  const rows = (await dbRows()).filter((r) => r.kind === "prometheus")
  const row = (id ? rows.find((r) => r.id === id) : undefined) ?? rows.find((r) => r.is_default) ?? rows[0]
  if (row) return { ds: toDTO(row), client: createPromClient({ url: row.url, auth: authFromRow(row) }) }

  if (env) {
    const { auth, ...dto } = env
    return { ds: { ...dto, is_default: true }, client: createPromClient({ url: env.url, auth }) }
  }
  return null
}
