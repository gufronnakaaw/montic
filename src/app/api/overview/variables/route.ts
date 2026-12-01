import { z } from "zod"

import { mockOverviewVariables } from "@/lib/mock/overview"
import { listServerOptions, pickServer } from "@/lib/prometheus/overview"
import { isDemoMode, resolvePrometheus } from "@/lib/server/data-sources"
import { handle, ok } from "@/lib/server/http"
import type { OverviewVariablesResponse } from "../types"

const querySchema = z.object({ ds: z.string().optional() })

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams
  const params = querySchema.parse({ ds: sp.get("ds") || undefined })

  if (isDemoMode()) return ok<OverviewVariablesResponse>(mockOverviewVariables())

  const resolved = await resolvePrometheus(params.ds)
  const res: OverviewVariablesResponse = {
    data_source: resolved
      ? { id: resolved.ds.id, name: resolved.ds.name, url: resolved.ds.url, is_default: resolved.ds.is_default }
      : null,
    servers: [],
    job: null,
    instance: null,
    error: null,
  }
  if (!resolved) return ok(res)

  try {
    const servers = await listServerOptions(resolved.client)
    const picked = pickServer(servers)
    return ok<OverviewVariablesResponse>({
      ...res,
      servers,
      job: picked?.job ?? null,
      instance: picked?.instance ?? null,
    })
  } catch (err) {
    return ok<OverviewVariablesResponse>({ ...res, error: err instanceof Error ? err.message : String(err) })
  }
})
