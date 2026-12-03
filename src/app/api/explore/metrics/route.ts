import { z } from "zod"

import type { MetricsResponse } from "@/lib/explore"
import { mockMetrics } from "@/lib/mock/explore"
import { listMetrics } from "@/lib/prometheus/explore"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"

const querySchema = z.object({ ds: z.string().max(100).optional() })

export const GET = handle(async (req: Request) => {
  const { ds } = querySchema.parse({ ds: new URL(req.url).searchParams.get("ds") || undefined })

  if (isDemoMode()) return ok<MetricsResponse>({ metrics: mockMetrics() })

  const resolved = await resolvePrometheus(ds)
  if (!resolved) return ok<MetricsResponse>({ metrics: [] })

  return ok<MetricsResponse>({ metrics: await listMetrics(resolved.client) })
})
