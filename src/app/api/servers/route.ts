import type { NextRequest } from "next/server"

import { demoServers, summarizeServers, type ServersResponse } from "@/lib/mock/servers"
import { demoTargets } from "@/lib/mock/targets"
import { getServersOverview } from "@/lib/prometheus/servers"
import { globalDefaults } from "@/lib/search-params"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"
import { isTimeRange } from "@/lib/time-range"

export const GET = handle(async (req: NextRequest) => {
  const params = req.nextUrl.searchParams
  const ds = params.get("ds")
  const rangeParam = params.get("range")
  const range = isTimeRange(rangeParam) ? rangeParam : globalDefaults.range

  if (isDemoMode()) {
    const targets = demoTargets()
    const servers = demoServers(
      Date.now(),
      targets.map((t) => ({ job: t.job, instance: t.instance, state: t.health })),
    )
    return ok<ServersResponse>({
      data_source: { id: "demo", name: "prometheus (demo)", url: "http://localhost:9090" },
      summary: summarizeServers(servers),
      servers,
      targets_total: targets.length,
    })
  }

  const resolved = await resolvePrometheus(ds)
  if (!resolved) {
    return ok<ServersResponse>({ data_source: null, summary: summarizeServers([]), servers: [], targets_total: 0 })
  }

  const data = await getServersOverview(resolved.client, range, resolved.ds)
  return ok<ServersResponse>({ data_source: resolved.ds, ...data })
})
