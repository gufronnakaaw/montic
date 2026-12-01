import { z } from "zod"

import { hasUsers } from "@/lib/server/auth"
import { authFrom, authType, createDataSourceSchema, testConnection } from "@/lib/server/data-source-admin"
import { fail, handle, ok, readJson } from "@/lib/server/http"

const schema = z.object({
  url: createDataSourceSchema.shape.url,
  auth_type: authType.default("none"),
  username: z.string().nullish(),
  secret: z.string().nullish(),
})

export const POST = handle(async (req: Request) => {
  if (await hasUsers()) return fail(403, "already_set_up", "montic is already set up. Sign in instead.")
  const body = await readJson(req, schema)
  return ok(
    await testConnection({ kind: "prometheus", url: body.url, auth: authFrom(body.auth_type, body.username, body.secret) }),
  )
})
