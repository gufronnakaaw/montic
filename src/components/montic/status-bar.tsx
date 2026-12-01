"use client"

import * as React from "react"
import { RefreshCw } from "lucide-react"

import { cn } from "@/lib/utils"
import { MonticMark } from "./logo"
import { useStatus } from "./use-status"

export function StatusBar() {
  return (
    <footer className="flex h-[calc(1.75rem+env(safe-area-inset-bottom))] shrink-0 items-center gap-2 border-t border-[#1c1c1c] pr-[max(1rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(1rem,env(safe-area-inset-left))] text-xs">
      <MonticMark className="size-3.5 shrink-0 text-ink-2" />
      <React.Suspense fallback={<span className="truncate text-[#8a8a8a]">connecting…</span>}>
        <StatusText />
      </React.Suspense>
    </footer>
  )
}

function StatusText() {
  const { data, isPending, isError, isFetching, refetch } = useStatus()

  let text = "connecting…"
  let tone = "text-[#8a8a8a]"
  if (isError) {
    text = "status unavailable"
    tone = "text-red"
  } else if (data) {
    if (!data.data_source) text = "no data source"
    else if (!data.prometheus.ok) {
      text = `${data.data_source.name} unreachable`
      tone = "text-red"
    } else text = `${data.data_source.name} connected`
  }

  return (
    <>
      <span className={cn("truncate", tone)} title={data?.prometheus.error}>
        {text}
      </span>
      <button
        type="button"
        aria-label="Refresh status"
        onClick={() => void refetch()}
        className="hidden size-5 place-items-center rounded text-ink-3 transition-colors hover:text-ink md:grid"
      >
        <RefreshCw className={cn("size-3.5", (isFetching || isPending) && "animate-spin")} />
      </button>
      {data?.data_source && data.prometheus.ok ? (
        <span className="ml-auto hidden truncate font-mono text-[11px] text-ink-3 md:inline">
          {data.targets.up}/{data.targets.total} targets up · {data.alerts_firing} alerts firing
          {data.prometheus.version ? ` · v${data.prometheus.version}` : ""}
        </span>
      ) : null}
    </>
  )
}
