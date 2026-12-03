import { z } from "zod"

import { EXPLORE_MAX_QUERY, exploreModes, type ExploreResponse } from "@/lib/explore"
import { mockInstant, mockRange } from "@/lib/mock/explore"
import { runInstant, runRange } from "@/lib/prometheus/explore"
import { timeRanges } from "@/lib/search-params"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { fail, handle, ok, readJson } from "@/lib/server/http"

const bodySchema = z.object({
  ds: z.string().max(100).optional(),
  query: z.string().trim().min(1, "Enter a PromQL query").max(EXPLORE_MAX_QUERY),
  mode: z.enum(exploreModes).default("range"),
  range: z.enum(timeRanges).default("1h"),
})

export const POST = handle(async (req: Request) => {
  const params = await readJson(req, bodySchema)
  const began = Date.now()

  if (isDemoMode()) {
    const data_source = { id: "demo", name: "demo-prometheus" }
    const base = { data_source, truncated: false }
    if (params.mode === "instant") {
      return ok<ExploreResponse>({ ...base, mode: "instant", ...mockInstant(params), took_ms: Date.now() - began })
    }
    return ok<ExploreResponse>({ ...base, mode: "range", ...mockRange(params), took_ms: Date.now() - began })
  }

  const resolved = await resolvePrometheus(params.ds)
  if (!resolved) return fail(404, "no_data_source", "Connect a Prometheus data source first")

  const data_source = { id: resolved.ds.id, name: resolved.ds.name }
  if (params.mode === "instant") {
    const r = await runInstant(resolved.client, params)
    return ok<ExploreResponse>({
      data_source,
      mode: "instant",
      ...r,
      truncated: r.total_series > r.series.length,
      took_ms: Date.now() - began,
    })
  }
  const r = await runRange(resolved.client, params)
  return ok<ExploreResponse>({
    data_source,
    mode: "range",
    ...r,
    truncated: r.total_series > r.series.length,
    took_ms: Date.now() - began,
  })
})
