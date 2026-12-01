import { handle, ok } from "@/lib/server/http"
import { resolvePrometheus, type DataSourceDTO } from "@/lib/server/data-sources"

export type StatusResponse = {
  data_source: DataSourceDTO | null
  prometheus: { ok: boolean; version: string | null; error?: string }
  targets: { up: number; total: number }
  alerts_firing: number
  scrape_interval: string | null
}

export const GET = handle(async (req: Request) => {
  const ds = new URL(req.url).searchParams.get("ds")
  const resolved = await resolvePrometheus(ds)
  if (!resolved) {
    return ok<StatusResponse>({
      data_source: null,
      prometheus: { ok: false, version: null },
      targets: { up: 0, total: 0 },
      alerts_firing: 0,
      scrape_interval: null,
    })
  }
  const client = resolved.client
  const [info, up, alerts, targets] = await Promise.allSettled([
    client.buildInfo(),
    client.query("up"),
    client.query('ALERTS{alertstate="firing"}'),
    client.targets(),
  ])

  const upItems = up.status === "fulfilled" ? up.value : []
  const reachable = info.status === "fulfilled" || up.status === "fulfilled"
  const error =
    info.status === "rejected"
      ? info.reason instanceof Error
        ? info.reason.message
        : String(info.reason)
      : undefined

  return ok<StatusResponse>({
    data_source: resolved.ds,
    prometheus: {
      ok: reachable,
      version: info.status === "fulfilled" ? info.value.version : null,
      ...(reachable ? {} : { error }),
    },
    targets: {
      up: upItems.filter((i) => i.value[1] === "1").length,
      total: upItems.length,
    },
    alerts_firing: alerts.status === "fulfilled" ? alerts.value.length : 0,
    scrape_interval:
      targets.status === "fulfilled" ? (targets.value.find((t) => t.scrapeInterval)?.scrapeInterval ?? null) : null,
  })
})
