import { connection } from "next/server"
import { z } from "zod"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { generateToken, sha256 } from "@/lib/server/crypto"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"
import { toTokenDTO, tokenName, toolsSchema, type ApiTokenDTO } from "@/lib/server/token-admin"
import { TOKEN_PREFIX, TOKEN_SCOPES } from "@/lib/tokens"

export type TokensResponse = { tokens: ApiTokenDTO[]; database_configured: boolean }

export const GET = handle(async () => {
  await connection()
  if (!isDatabaseConfigured()) return ok<TokensResponse>({ tokens: [], database_configured: false })
  const rows = await getDb().apiToken.findMany({ orderBy: { created_at: "desc" } })
  return ok<TokensResponse>({ tokens: rows.map(toTokenDTO), database_configured: true })
})

const createSchema = z.object({
  name: tokenName,
  scope: z.enum(TOKEN_SCOPES).default("service_discovery"),
  expires_in_days: z.number().int().min(1).max(3650).nullable().default(null),
  tools: toolsSchema.default([]),
})

export const POST = handle(async (req: Request) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const body = await readJson(req, createSchema)
  if (body.scope === "mcp" && body.tools.length === 0) {
    return fail(400, "invalid_request", "Pick at least one tool")
  }

  const prefix = TOKEN_PREFIX[body.scope]
  const token = generateToken(prefix)
  const row = await getDb().apiToken.create({
    data: {
      name: body.name,
      scope: body.scope,
      token_hash: sha256(token),
      prefix: token.slice(0, prefix.length + 5),
      expires_at: body.expires_in_days ? new Date(Date.now() + body.expires_in_days * 86_400_000) : null,
      tools: body.scope === "mcp" ? body.tools : [],
    },
  })
  return ok({ token: toTokenDTO(row), plain_token: token }, { status: 201 })
})
