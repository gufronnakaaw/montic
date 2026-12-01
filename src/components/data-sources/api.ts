"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch, ApiError } from "@/lib/api-client"

export type DataSourceKind = "prometheus" | "alertmanager"
export type AuthType = "none" | "basic" | "bearer"

export type DataSource = {
  id: string
  name: string
  kind: DataSourceKind
  url: string
  auth_type: AuthType
  username: string | null
  has_secret: boolean
  is_default: boolean
  source: "db" | "env"
  created_at: string | null
  managed_targets: number
}

export type DataSourcesResponse = { data_sources: DataSource[]; database_configured: boolean }

export type ConnectionResult =
  | { ok: true; version: string | null; series: number | null; latency_ms: number }
  | { ok: false; error: string; latency_ms: number }

export type HealthResult = ConnectionResult & { checked_at: string }

export const dsKeys = {
  all: ["data-sources"] as const,
  health: (id: string) => ["data-sources", id, "health"] as const,
}

export function useDataSources() {
  return useQuery({
    queryKey: dsKeys.all,
    queryFn: () => apiFetch<DataSourcesResponse>("/api/data-sources"),
    staleTime: 30_000,
  })
}

export function useDataSourceHealth(id: string, enabled = true) {
  return useQuery({
    queryKey: dsKeys.health(id),
    queryFn: () => apiFetch<HealthResult>(`/api/data-sources/${encodeURIComponent(id)}/health`),
    refetchInterval: 60_000,
    staleTime: 50_000,
    retry: 0,
    enabled,
  })
}

export function useInvalidateAfterDataSourceChange() {
  const qc = useQueryClient()
  return (opts: { everything?: boolean } = {}) =>
    opts.everything ? qc.invalidateQueries() : qc.invalidateQueries({ queryKey: dsKeys.all })
}

export function hostPort(url: string) {
  try {
    const u = new URL(url)
    return u.port ? `${u.hostname}:${u.port}` : u.hostname
  } catch {
    return url
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "database_not_configured") {
      return "No database is configured. Set DATABASE_URL in your environment to save changes (see .env.example)."
    }
    if (err.code === "invalid_request" && Array.isArray(err.details) && err.details[0]?.message) {
      return String(err.details[0].message)
    }
    return err.message
  }
  return err instanceof Error ? err.message : String(err)
}

export const KIND_LABEL: Record<DataSourceKind, string> = { prometheus: "Prometheus", alertmanager: "Alertmanager" }
export const AUTH_LABEL: Record<AuthType, string> = { none: "None", basic: "Basic", bearer: "Bearer" }
