"use client"

import { useQueryStates } from "nuqs"

import { filterOptions, globalSearchParams } from "@/lib/search-params"
import { RANGE_SECONDS, REFRESH_MS, stepForRange } from "@/lib/time-range"
import { useDataSourceSelection } from "./use-data-source-selection"
import { useRefreshInterval } from "./use-refresh-interval"

export function useLiveSettings() {
  const [{ range }] = useQueryStates(globalSearchParams, filterOptions)
  const ds = useDataSourceSelection()
  const refresh = useRefreshInterval()
  const rangeSeconds = RANGE_SECONDS[range]
  return {
    range,
    refresh,
    ds,
    rangeSeconds,
    step: stepForRange(rangeSeconds),
    refetchInterval: REFRESH_MS[refresh],
  }
}
