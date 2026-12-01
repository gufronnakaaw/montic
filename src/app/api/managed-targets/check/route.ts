import { z } from "zod"

import { getDb, isDatabaseConfigured } from "@/lib/db"
import { resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"
import { addressError, matchActiveTargets } from "@/lib/server/targets"

export type TargetCheckResponse = {
  address: string
  scraped: boolean
  scraped_by: { job: string; health: string; scrape_url: string; managed_by_montic: boolean }[]
  managed: boolean
  managed_targets: { id: string; job: string; display_name: string | null; data_source_id: string }[]
  data_source: { id: string; name: string } | null
  prometheus_error?: string
}

const query = z.object({
  address: z.string().trim().min(1),
  job: z.string().trim().optional(),
  ds: z.string().trim().optional(),
})

export const GET = handle(async (req: Request) => {
  const q = query.parse(Object.fromEntries(new URL(req.url).searchParams))
  const empty: TargetCheckResponse = {
    address: q.address,
    scraped: false,
    scraped_by: [],
    managed: false,
    managed_targets: [],
    data_source: null,
  }
  if (addressError(q.address)) return ok(empty)

  const resolved = await resolvePrometheus(q.ds || null)
  let scrapedBy: TargetCheckResponse["scraped_by"] = []
  let prometheusError: string | undefined
  if (resolved) {
    try {
      const active = await resolved.client.targets()
      scrapedBy = matchActiveTargets(active, q.address).map((t) => ({
        job: t.labels?.job ?? t.scrapePool,
        health: t.health,
        scrape_url: t.scrapeUrl,
        managed_by_montic: t.labels?.montic_managed === "true" || t.discoveredLabels?.montic_managed === "true",
      }))
    } catch (err) {
      prometheusError = err instanceof Error ? err.message : String(err)
    }
  }

  const managed = isDatabaseConfigured()
    ? await getDb().target.findMany({
        where: {
          address: { equals: q.address, mode: "insensitive" },
          ...(q.job ? { job: q.job } : {}),
          ...(resolved?.ds.source === "db" ? { data_source_id: resolved.ds.id } : {}),
        },
        select: { id: true, job: true, display_name: true, data_source_id: true },
      })
    : []

  return ok<TargetCheckResponse>({
    ...empty,
    scraped: scrapedBy.length > 0,
    scraped_by: scrapedBy,
    managed: managed.length > 0,
    managed_targets: managed,
    data_source: resolved ? { id: resolved.ds.id, name: resolved.ds.name } : null,
    ...(prometheusError ? { prometheus_error: prometheusError } : {}),
  })
})
