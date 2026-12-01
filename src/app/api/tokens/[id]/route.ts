import { z } from "zod"

import { getDb } from "@/lib/db"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"
import { toTokenDTO, tokenName, toolsSchema } from "@/lib/server/token-admin"

type Ctx = { params: Promise<{ id: string }> }

const updateSchema = z.object({
  name: tokenName.optional(),
  tools: toolsSchema.optional(),
})

export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  const body = await readJson(req, updateSchema)
  const db = getDb()

  const row = await db.apiToken.findUnique({ where: { id } })
  if (!row) return fail(404, "not_found", "Token not found")
  if (row.revoked_at) return fail(409, "token_revoked", "A revoked token can't be edited")
  if (body.tools && row.scope !== "mcp") {
    return fail(400, "invalid_request", "Only MCP tokens have tool access")
  }
  if (body.tools && body.tools.length === 0) {
    return fail(400, "invalid_request", "Pick at least one tool")
  }

  const updated = await db.apiToken.update({
    where: { id },
    data: { ...(body.name ? { name: body.name } : {}), ...(body.tools ? { tools: body.tools } : {}) },
  })
  return ok({ token: toTokenDTO(updated) })
})

export const DELETE = handle(async (req: Request, { params }: Ctx) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  const purge = new URL(req.url).searchParams.get("purge") === "1"
  const db = getDb()
  const row = await db.apiToken.findUnique({ where: { id } })
  if (!row) return fail(404, "not_found", "Token not found")

  if (purge) {
    const expired = row.expires_at !== null && row.expires_at.getTime() <= Date.now()
    if (!row.revoked_at && !expired) return fail(409, "not_revoked", "Revoke the token before removing it")
    await db.apiToken.delete({ where: { id } })
    return ok({ id, deleted: true })
  }
  const updated = row.revoked_at ? row : await db.apiToken.update({ where: { id }, data: { revoked_at: new Date() } })
  return ok({ id, revoked_at: updated.revoked_at?.toISOString() ?? null })
})
