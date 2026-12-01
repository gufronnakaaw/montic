import { z } from "zod"

import { MCP_TOOL_NAMES, tokenStatus, type McpToolName, type TokenScope, type TokenStatus } from "@/lib/tokens"

export type ApiTokenDTO = {
  id: string
  name: string
  prefix: string
  scope: TokenScope
  status: TokenStatus
  tools: McpToolName[]
  expires_at: string | null
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
}

type Row = {
  id: string
  name: string
  prefix: string
  scope: TokenScope
  expires_at: Date | null
  last_used_at: Date | null
  revoked_at: Date | null
  created_at: Date
  tools: string[]
}

export function toTokenDTO(r: Row): ApiTokenDTO {
  return {
    id: r.id,
    name: r.name,
    prefix: r.prefix,
    scope: r.scope,
    status: tokenStatus(r),
    tools: MCP_TOOL_NAMES.filter((name) => r.tools.includes(name)),
    expires_at: r.expires_at?.toISOString() ?? null,
    last_used_at: r.last_used_at?.toISOString() ?? null,
    revoked_at: r.revoked_at?.toISOString() ?? null,
    created_at: r.created_at.toISOString(),
  }
}

export const toolsSchema = z.array(z.enum(MCP_TOOL_NAMES)).max(MCP_TOOL_NAMES.length).transform((t) => [...new Set(t)])

export const tokenName = z.string().trim().min(1, "Name is required").max(64)
