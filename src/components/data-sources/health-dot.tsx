"use client"

import { cn } from "@/lib/utils"
import { useDataSourceHealth, type DataSource } from "./api"

export function HealthDot({ ds, withLabel, className }: { ds: DataSource; withLabel?: boolean; className?: string }) {
  const { data, isPending, isError, error } = useDataSourceHealth(ds.id)
  const ok = data?.ok === true
  const title = isPending
    ? "Checking…"
    : isError
      ? `Health check failed: ${error instanceof Error ? error.message : "error"}`
      : data?.ok
        ? `Reachable${data.version ? ` · v${data.version}` : ""} · ${data.latency_ms}ms`
        : `Unreachable: ${data && !data.ok ? data.error : ""}`
  const dot = (
    <span
      title={withLabel ? undefined : title}
      aria-label={withLabel ? undefined : title}
      role={withLabel ? undefined : "img"}
      className={cn("size-1.5 shrink-0 rounded-full", isPending ? "animate-pulse bg-ink-4" : ok ? "bg-green" : "bg-red", !withLabel && className)}
    />
  )
  if (!withLabel) return dot
  return (
    <span title={title} className={cn("inline-flex items-center gap-1.5 font-mono text-[11.5px]", className)}>
      {dot}
      <span className={isPending ? "text-ink-3" : ok ? "text-green-2" : "text-red"}>
        {isPending ? "checking" : ok ? (data?.ok ? `${data.latency_ms}ms` : "up") : "down"}
      </span>
    </span>
  )
}
