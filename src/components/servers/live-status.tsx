"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { Database, Plus, RotateCw, Server } from "lucide-react"

import { EmptyState, ErrorState, StateButton } from "@/components/montic/states"

export function useNow(intervalMs = 1000) {
  const [now, setNow] = React.useState(() => (typeof window === "undefined" ? 0 : Date.now()))
  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function agoText(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  return `${Math.floor(s / 3600)}h ago`
}

export function UpdatedAgo({ updatedAt, fetching }: { updatedAt: number; fetching?: boolean }) {
  const now = useNow()
  return (
    <span className="font-mono text-[11.5px] text-ink-3" suppressHydrationWarning>
      {updatedAt ? `Updated ${agoText(now - updatedAt)}` : fetching === false ? "Not updated" : "Loading…"}
    </span>
  )
}

export function AddDialogLink({ value, children }: { value: string; children: React.ReactNode }) {
  const pathname = usePathname()
  const params = useSearchParams()
  const next = new URLSearchParams(params.toString())
  next.set("add", value)
  return (
    <Link
      href={`${pathname}?${next.toString()}`}
      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-3"
    >
      <Plus className="size-3.5" />
      {children}
    </Link>
  )
}

const SECONDARY_LINK =
  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"

export function NoServersState({ source, targets }: { source: string; targets: number }) {
  return (
    <EmptyState
      icon={Server}
      title="No servers yet"
      description={
        <>
          <span className="font-mono text-ink-2">{source}</span> is connected
          {targets ? ` and scraping ${targets} ${targets === 1 ? "target" : "targets"}` : ""}, but none of them run
          node_exporter. Servers come from node_exporter; other exporters such as nginx or mysql show up under Scrape
          targets.
        </>
      }
      action={
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/servers?add=server"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-3"
          >
            <Plus className="size-3.5" />
            Add server
          </Link>
          <Link href="/targets" className={SECONDARY_LINK}>
            View scrape targets
          </Link>
        </div>
      }
    />
  )
}

export function NoDataSourceState({ what }: { what: string }) {
  return (
    <EmptyState
      icon={Database}
      title="No data source yet"
      description={`Connect a Prometheus server to see your ${what}.`}
      action={<AddDialogLink value="datasource">Add data source</AddDialogLink>}
    />
  )
}

export function QueryErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message = error instanceof Error ? error.message : String(error)
  return (
    <ErrorState
      title="Couldn't load data from Prometheus"
      message={message}
      action={
        <StateButton onClick={onRetry}>
          <RotateCw className="size-3.5" />
          Retry
        </StateButton>
      }
    />
  )
}
