import { z } from "zod"

import { FRESH_UNAME } from "@/lib/prometheus/client"
import { handle, ok } from "@/lib/server/http"
import { listDataSources, resolvePrometheus } from "@/lib/server/data-sources"

export type SearchItem = { id: string; label: string; description?: string; href: string }
export type SearchResponse = {
  pages: SearchItem[]
  servers: SearchItem[]
  targets: SearchItem[]
  data_sources: SearchItem[]
}

const PAGES: SearchItem[] = [
  { id: "overview", label: "Overview", description: "Dashboard", href: "/" },
  { id: "servers", label: "Servers", description: "Machines running node_exporter", href: "/servers" },
  { id: "targets", label: "Scrape targets", description: "Everything Prometheus scrapes", href: "/targets" },
  { id: "data-sources", label: "Data sources", description: "Settings · Prometheus and Alertmanager", href: "/settings/data-sources" },
  { id: "api-tokens", label: "API tokens", description: "Settings · service discovery and MCP", href: "/settings/tokens" },
  { id: "dashboards", label: "Dashboards", description: "Coming soon", href: "/dashboards" },
  { id: "explore", label: "Explore", description: "PromQL, coming soon", href: "/explore" },
  { id: "alerts", label: "Alerts", description: "Coming soon", href: "/alerts" },
]

const LIMIT = 8
const schema = z.object({ q: z.string().trim().max(200).default(""), ds: z.string().optional() })

const match = (q: string, ...fields: (string | undefined)[]) =>
  !q || fields.some((f) => f?.toLowerCase().includes(q))

export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams
  const { q: raw, ds } = schema.parse({ q: sp.get("q") ?? "", ds: sp.get("ds") ?? undefined })
  const q = raw.toLowerCase()

  const [sources, resolved] = await Promise.all([
    listDataSources().catch(() => []),
    resolvePrometheus(ds).catch(() => null),
  ])

  let servers: SearchItem[] = []
  let targets: SearchItem[] = []
  if (resolved) {
    const [n, t] = await Promise.allSettled([
      resolved.client.query(FRESH_UNAME),
      resolved.client.targets(),
    ])
    if (n.status === "fulfilled") {
      servers = n.value
        .map((i) => ({
          id: `server:${i.metric.instance}`,
          label: i.metric.nodename || i.metric.instance || "unknown",
          description: i.metric.instance,
          href: `/?job=${encodeURIComponent(i.metric.job ?? "")}&instance=${encodeURIComponent(i.metric.instance ?? "")}`,
          _k: [i.metric.nodename, i.metric.instance],
        }))
        .filter((i) => match(q, ...i._k))
        .slice(0, LIMIT)
        .map(({ _k, ...rest }) => (void _k, rest))
    }
    if (t.status === "fulfilled") {
      targets = t.value
        .filter((x) => match(q, x.labels.job, x.labels.instance))
        .slice(0, LIMIT)
        .map((x) => ({
          id: `target:${x.scrapePool}:${x.labels.instance}`,
          label: x.labels.instance ?? x.scrapeUrl,
          description: `${x.labels.job ?? x.scrapePool} · ${x.health}`,
          href: `/targets?q=${encodeURIComponent(x.labels.instance ?? "")}`,
        }))
    }
  }

  return ok<SearchResponse>({
    pages: PAGES.filter((p) => match(q, p.label, p.description)).slice(0, LIMIT),
    servers,
    targets,
    data_sources: sources
      .filter((s) => s.kind === "prometheus" && match(q, s.name, s.url))
      .slice(0, LIMIT)
      .map((s) => ({ id: s.id, label: s.name, description: s.url, href: `?ds=${encodeURIComponent(s.id)}` })),
  })
})
