import { getDb, isDatabaseConfigured } from "@/lib/db"
import { fail, handle } from "@/lib/server/http"
import { toSdGroups, verifySdToken } from "@/lib/server/sd"

export const GET = handle(async (req: Request, { params }: { params: Promise<{ job: string }> }) => {
  const { job } = await params
  if (!isDatabaseConfigured()) {
    return fail(409, "database_not_configured", "No database is configured; montic has no managed targets to serve.")
  }
  const auth = await verifySdToken(req)
  if (!auth.ok) {
    const res = fail(auth.status, auth.code, auth.message)
    if (auth.status === 401) res.headers.set("WWW-Authenticate", 'Bearer realm="montic"')
    return res
  }
  const ds = new URL(req.url).searchParams.get("ds")
  const targets = await getDb().target.findMany({
    where: { job, enabled: true, ...(ds ? { data_source_id: ds } : {}) },
    orderBy: { created_at: "asc" },
  })
  return new Response(JSON.stringify(toSdGroups(targets)), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  })
})
