import { verifyApiToken } from "./api-tokens"

export type SdGroup = { targets: string[]; labels: Record<string, string> }

type SdTarget = {
  address: string
  job: string
  display_name: string | null
  scheme: "http" | "https"
  metrics_path: string
  scrape_interval: string | null
  scrape_timeout: string | null
  module: string | null
  labels: unknown
}

export function toSdGroups(targets: SdTarget[]): SdGroup[] {
  return targets.map((t) => {
    const extra =
      t.labels && typeof t.labels === "object" && !Array.isArray(t.labels)
        ? Object.fromEntries(Object.entries(t.labels as Record<string, unknown>).map(([k, v]) => [k, String(v)]))
        : {}
    const labels: Record<string, string> = {
      ...extra,
      __scheme__: t.scheme,
      __metrics_path__: t.metrics_path || "/metrics",
    }
    if (t.scrape_interval) labels.__scrape_interval__ = t.scrape_interval
    if (t.scrape_timeout) labels.__scrape_timeout__ = t.scrape_timeout
    if (t.module) labels.__param_module = t.module
    labels.montic_managed = "true"
    labels.montic_name = t.display_name || t.address
    return { targets: [t.address], labels }
  })
}

export function verifySdToken(req: Request) {
  return verifyApiToken(
    req,
    "service_discovery",
    "Missing bearer token. Configure `authorization.credentials` in http_sd_configs.",
  )
}

export function publicBaseUrl(req: Request): string {
  const env = process.env.MONTIC_PUBLIC_URL?.trim()
  if (env) return env.replace(/\/+$/, "")
  const url = new URL(req.url)
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "")
  return `${proto}://${host}`
}
