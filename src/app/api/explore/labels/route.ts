import { z } from "zod"

import type { MetricLabelsResponse } from "@/lib/explore"
import { mockSeries } from "@/lib/mock/explore"
import { groupLabels, metricLabels } from "@/lib/prometheus/explore"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { fail, handle, ok } from "@/lib/server/http"

const querySchema = z.object({
  ds: z.string().max(100).optional(),
  metric: z.string().regex(/^[a-zA-Z_:][a-zA-Z0-9_:]*$/, "Invalid metric name"),
})

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams
  const { ds, metric } = querySchema.parse({ ds: sp.get("ds") || undefined, metric: sp.get("metric") ?? "" })

  if (isDemoMode()) return ok<MetricLabelsResponse>(groupLabels(metric, mockSeries(metric)))

  const resolved = await resolvePrometheus(ds)
  if (!resolved) return fail(404, "no_data_source", "Connect a Prometheus data source first")

  return ok<MetricLabelsResponse>(await metricLabels(resolved.client, metric))
})
