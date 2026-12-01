import { getDb, isDatabaseConfigured } from "@/lib/db"
import { handle, ok } from "@/lib/server/http"
import { publicBaseUrl } from "@/lib/server/sd"

export type SdInfoResponse = {
  base_url: string
  public_url_configured: boolean
  jobs: string[]
  database_configured: boolean
}

export const GET = handle(async (req: Request) => {
  const jobs = new Set<string>(["node"])
  if (isDatabaseConfigured()) {
    const rows = await getDb().target.findMany({ distinct: ["job"], select: { job: true } })
    for (const r of rows) jobs.add(r.job)
  }
  return ok<SdInfoResponse>({
    base_url: publicBaseUrl(req),
    public_url_configured: Boolean(process.env.MONTIC_PUBLIC_URL?.trim()),
    jobs: [...jobs].sort((a, b) => (a === "node" ? -1 : b === "node" ? 1 : a.localeCompare(b))),
    database_configured: isDatabaseConfigured(),
  })
})
