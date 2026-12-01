"use client"

import { Clock, RefreshCw } from "lucide-react"
import { useQueryStates } from "nuqs"

import {
  filterOptions,
  globalDefaults,
  globalSearchParams,
  type RefreshInterval,
  type TimeRange,
} from "@/lib/search-params"
import { setRefreshInterval, useRefreshInterval } from "@/hooks/use-refresh-interval"
import { FilterDropdown, type DropdownOption } from "./filter-dropdown"

const TIME_RANGES: DropdownOption<TimeRange>[] = [
  { value: "5m", label: "Last 5 minutes", compactLabel: "5m" },
  { value: "15m", label: "Last 15 minutes", compactLabel: "15m" },
  { value: "1h", label: "Last 1 hour", compactLabel: "1h" },
  { value: "6h", label: "Last 6 hours", compactLabel: "6h" },
  { value: "24h", label: "Last 24 hours", compactLabel: "24h" },
  { value: "7d", label: "Last 7 days", compactLabel: "7d" },
]

const REFRESH: DropdownOption<RefreshInterval>[] = [
  { value: "off", label: "Off" },
  { value: "5s", label: "5s" },
  { value: "15s", label: "15s" },
  { value: "30s", label: "30s" },
  { value: "1m", label: "1m" },
  { value: "5m", label: "5m" },
]

function TimeControlsView({
  range,
  refresh,
  onRangeChange,
  onRefreshChange,
}: {
  range: TimeRange
  refresh: RefreshInterval
  onRangeChange?: (v: TimeRange) => void
  onRefreshChange?: (v: RefreshInterval) => void
}) {
  return (
    <>
      <FilterDropdown
        size="md"
        align="end"
        heading="Time range"
        icon={<Clock />}
        options={TIME_RANGES}
        value={range}
        onValueChange={onRangeChange}
        compactBelow="md"
        className="pr-2.5 max-md:h-9"
      />
      <FilterDropdown
        size="md"
        align="end"
        heading="Auto refresh"
        icon={<RefreshCw />}
        options={REFRESH}
        value={refresh}
        onValueChange={onRefreshChange}
        mono
        compactBelow="md"
        className="max-md:h-9"
      />
    </>
  )
}

export function TimeControls() {
  const [{ range }, setParams] = useQueryStates(globalSearchParams, filterOptions)
  const refresh = useRefreshInterval()
  return (
    <TimeControlsView
      range={range}
      refresh={refresh}
      onRangeChange={(v) => setParams({ range: v })}
      onRefreshChange={setRefreshInterval}
    />
  )
}

export function TimeControlsFallback() {
  return <TimeControlsView range={globalDefaults.range} refresh={globalDefaults.refresh} />
}
