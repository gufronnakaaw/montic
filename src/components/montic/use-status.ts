"use client"

import { useQuery } from "@tanstack/react-query"

import type { StatusResponse } from "@/app/api/status/route"
import { apiFetch, qs } from "@/lib/api-client"
import { useLiveSettings } from "@/hooks/use-live-settings"

export function useStatus() {
  const { ds } = useLiveSettings()
  return useQuery({
    queryKey: ["status", ds],
    queryFn: () => apiFetch<StatusResponse>(`/api/status${qs({ ds })}`),
    refetchInterval: 30_000,
    staleTime: 15_000,
  })
}
