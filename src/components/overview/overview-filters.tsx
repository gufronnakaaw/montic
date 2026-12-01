"use client"

import * as React from "react"

import { FilterBar } from "@/components/montic/panel"
import { stepForRange, RANGE_SECONDS } from "@/lib/time-range"
import { globalDefaults } from "@/lib/search-params"
import { formatStep } from "./chart-utils"
import { OverviewVariables, OverviewVariablesFallback } from "./overview-variables"
import { useOverviewData } from "./use-overview"

function ago(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.floor(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`
}

function UpdatedStatus() {
  const { data, dataUpdatedAt, isFetching } = useOverviewData()
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const step = data ? formatStep(data.step) : null
  const updated = dataUpdatedAt ? `Updated ${ago(now - dataUpdatedAt)}` : isFetching ? "Loading…" : "—"
  return <StatusText>{step ? `${updated} · step ${step}` : updated}</StatusText>
}

function StatusText({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[11.5px] text-ink-3">{children}</span>
}

export function OverviewFilters() {
  return (
    <FilterBar
      right={
        <React.Suspense
          fallback={<StatusText>step {formatStep(stepForRange(RANGE_SECONDS[globalDefaults.range]))}</StatusText>}
        >
          <UpdatedStatus />
        </React.Suspense>
      }
    >
      <React.Suspense fallback={<OverviewVariablesFallback />}>
        <OverviewVariables />
      </React.Suspense>
    </FilterBar>
  )
}
