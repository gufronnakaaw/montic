import { getDb, isDatabaseConfigured } from "@/lib/db"
import { tokenStatus, type TokenScope } from "@/lib/tokens"
import { sha256 } from "./crypto"

export type TokenCheck =
  | { ok: true; id: string; name: string; tools: string[] }
  | { ok: false; status: number; code: string; message: string }

const SCOPE_LABEL: Record<TokenScope, string> = { service_discovery: "service discovery", mcp: "MCP" }

export function bearerFrom(req: Request): string | null {
  const match = /^Bearer\s+(.+)$/i.exec((req.headers.get("authorization") ?? "").trim())
  return match ? match[1].trim() : null
}

export async function verifyApiToken(req: Request, scope: TokenScope, missingHint: string): Promise<TokenCheck> {
  if (!isDatabaseConfigured()) {
    return { ok: false, status: 409, code: "database_not_configured", message: "No database is configured." }
  }
  const plain = bearerFrom(req)
  if (!plain) return { ok: false, status: 401, code: "unauthorized", message: missingHint }

  const token = await getDb().apiToken.findUnique({
    where: { token_hash: sha256(plain) },
  })
  if (!token) return { ok: false, status: 401, code: "unauthorized", message: "Invalid token" }

  const status = tokenStatus(token)
  if (status === "revoked") return { ok: false, status: 403, code: "token_revoked", message: "This token was revoked" }
  if (status === "expired") return { ok: false, status: 401, code: "token_expired", message: "This token has expired" }
  if (token.scope !== scope) {
    return { ok: false, status: 403, code: "forbidden", message: `This token is not valid for ${SCOPE_LABEL[scope]}` }
  }

  await getDb()
    .apiToken.update({ where: { id: token.id }, data: { last_used_at: new Date() } })
    .catch(() => undefined)
  return { ok: true, id: token.id, name: token.name, tools: token.tools }
}
