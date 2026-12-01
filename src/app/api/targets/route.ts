import type { NextRequest } from "next/server"

import { demoServers, serverRefs } from "@/lib/mock/servers"
import { DEMO_METRICS_PATHS, demoTargets, type TargetsResponse } from "@/lib/mock/targets"
import { emptyTargets, getTargetsOverview, summarizeTargets } from "@/lib/prometheus/targets"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"

export const GET = handle(async (req: NextRequest) => {
  const ds = req.nextUrl.searchParams.get("ds")

  if (isDemoMode()) {
    const serverFor = serverRefs(demoServers())
    const targets = demoTargets().map((t) => ({ ...t, server: serverFor(t.instance) }))
    return ok<TargetsResponse>({
      data_source: { id: "demo", name: "prometheus (demo)", url: "http://localhost:9090" },
      ...summarizeTargets(targets, DEMO_METRICS_PATHS),
      targets,
    })
  }

  const resolved = await resolvePrometheus(ds)
  if (!resolved) return ok<TargetsResponse>({ data_source: null, ...emptyTargets() })

  const data = await getTargetsOverview(resolved.client, resolved.ds)
  return ok<TargetsResponse>({ data_source: resolved.ds, ...data })
})
