import { z } from "zod"

import { mockOverview } from "@/lib/mock/overview"
import { emptyOverview, fetchOverview } from "@/lib/prometheus/overview"
import { timeRanges } from "@/lib/search-params"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"
import { rangeWindow } from "@/lib/time-range"
import type { OverviewResponse } from "./types"

const querySchema = z.object({
  ds: z.string().optional(),
  job: z.string().max(200).optional(),
  instance: z.string().max(300).optional(),
  range: z.enum(timeRanges).default("1h"),
})

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams
  const params = querySchema.parse({
    ds: sp.get("ds") || undefined,
    job: sp.get("job") || undefined,
    instance: sp.get("instance") || undefined,
    range: sp.get("range") || undefined,
  })

  if (isDemoMode()) return ok<OverviewResponse>(mockOverview(params))

  const resolved = await resolvePrometheus(params.ds)
  if (!resolved) {
    const { start, end, step } = rangeWindow(params.range)
    return ok<OverviewResponse>(
      emptyOverview({ data_source: null, job: null, instance: null, range: params.range, step, start, end }),
    )
  }

  const { ds, client } = resolved
  const data = await fetchOverview(client, params, {
    data_source: { id: ds.id, name: ds.name, url: ds.url, is_default: ds.is_default },
  })
  return ok<OverviewResponse>(data)
})
