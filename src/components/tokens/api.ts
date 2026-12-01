"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api-client"
import type { TokensResponse } from "@/app/api/tokens/route"
import type { ApiTokenDTO } from "@/lib/server/token-admin"
import type { McpToolName, TokenScope } from "@/lib/tokens"

export type ApiToken = ApiTokenDTO

export const tokenKeys = { all: ["tokens"] as const }

export function useTokens() {
  return useQuery({
    queryKey: tokenKeys.all,
    queryFn: () => apiFetch<TokensResponse>("/api/tokens"),
  })
}

export type CreateTokenInput = {
  name: string
  scope: TokenScope
  expires_in_days: number | null
  tools?: McpToolName[]
}

export function useCreateToken() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTokenInput) =>
      apiFetch<{ token: ApiToken; plain_token: string }>("/api/tokens", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: tokenKeys.all }),
  })
}

export function useUpdateToken() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; tools?: McpToolName[] }) =>
      apiFetch<{ token: ApiToken }>(`/api/tokens/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: tokenKeys.all }),
  })
}

export function useTokenAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, token }: { kind: "revoke" | "remove"; token: ApiToken }) =>
      apiFetch(`/api/tokens/${token.id}${kind === "remove" ? "?purge=1" : ""}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: tokenKeys.all }),
  })
}

export function relative(iso: string | null, { future = "in", past = "ago" } = {}): string {
  if (!iso) return "never"
  const diff = Math.round((new Date(iso).getTime() - Date.now()) / 1000)
  const s = Math.abs(diff)
  const v =
    s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`
  return diff >= 0 ? `${future} ${v}` : `${v} ${past}`
}
