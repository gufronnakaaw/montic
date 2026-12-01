"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useQueryStates } from "nuqs"

import type { OverviewResponse, OverviewVariablesResponse } from "@/app/api/overview/types"
import { useLiveSettings } from "@/hooks/use-live-settings"
import { apiFetch, qs } from "@/lib/api-client"
import { filterOptions, overviewSearchParams } from "@/lib/search-params"

export function useOverviewParams() {
  const [vars, setVars] = useQueryStates(overviewSearchParams, filterOptions)
  const live = useLiveSettings()

  return {
    ...live,
    job: vars.job,
    instance: vars.instance,
    setServer: (job: string, instance: string) => setVars({ job, instance }),
  }
}

export function useOverviewData() {
  const { ds, job, instance, range, refetchInterval } = useOverviewParams()
  return useQuery({
    queryKey: ["overview", { ds, job, instance, range }],
    queryFn: ({ signal }) => apiFetch<OverviewResponse>(`/api/overview${qs({ ds, job, instance, range })}`, { signal }),
    refetchInterval,
    placeholderData: keepPreviousData,
  })
}

export function useOverviewVariables() {
  const { ds, refetchInterval } = useOverviewParams()
  return useQuery({
    queryKey: ["overview-variables", { ds }],
    queryFn: ({ signal }) => apiFetch<OverviewVariablesResponse>(`/api/overview/variables${qs({ ds })}`, { signal }),
    staleTime: 30_000,
    refetchInterval: refetchInterval ? Math.max(refetchInterval, 30_000) : false,
    placeholderData: keepPreviousData,
  })
}
