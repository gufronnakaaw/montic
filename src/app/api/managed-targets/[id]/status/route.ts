import { getDb } from "@/lib/db"
import { sampleValue, type PromClient } from "@/lib/prometheus/client"
import { databaseRequired } from "@/lib/server/data-source-admin"
import { resolvePrometheus } from "@/lib/server/data-sources"
import { fail, handle, ok } from "@/lib/server/http"
import { matchActiveTargets } from "@/lib/server/targets"

export type NodePreview = {
  cpu_pct: number | null
  mem_pct: number | null
  disk_pct: number | null
  uptime_seconds: number | null
}

export type ExporterCheck = {
  node_exporter: boolean
  looks_like: { job: string; exporter: string } | null
}

export type TargetStatusResponse = {
  id: string
  status: "pending" | "up" | "down"
  discovered: boolean
  last_error: string | null
  last_scrape: string | null
  scrape_url: string | null
  instance: string | null
  data_source: { id: string; name: string } | null
  preview: NodePreview | null
  exporter_check: ExporterCheck | null
  prometheus_error?: string
}

const KNOWN_EXPORTERS: [prefix: string, job: string, exporter: string][] = [
  ["windows_", "windows", "windows_exporter"],
  ["nginx_", "nginx", "nginx_exporter"],
  ["mysql_", "mysql", "mysqld_exporter"],
  ["pg_", "postgres", "postgres_exporter"],
  ["redis_", "redis", "redis_exporter"],
  ["mongodb_", "mongodb", "mongodb_exporter"],
  ["haproxy_", "haproxy", "haproxy_exporter"],
  ["apache_", "apache", "apache_exporter"],
  ["probe_", "blackbox", "blackbox_exporter"],
  ["container_", "cadvisor", "cAdvisor"],
  ["elasticsearch_", "elasticsearch", "elasticsearch_exporter"],
  ["rabbitmq_", "rabbitmq", "rabbitmq_exporter"],
  ["kafka_", "kafka", "kafka_exporter"],
  ["memcached_", "memcached", "memcached_exporter"],
  ["phpfpm_", "php-fpm", "php-fpm_exporter"],
  ["traefik_", "traefik", "Traefik"],
  ["caddy_", "caddy", "Caddy"],
  ["prometheus_", "prometheus", "Prometheus"],
]

async function exporterCheck(client: PromClient, job: string, instance: string): Promise<ExporterCheck | null> {
  const sel = `job="${escape(job)}",instance="${escape(instance)}"`
  try {
    const node = await client.query(`count(node_uname_info{${sel}})`)
    if (node.length && (sampleValue(node[0].value) ?? 0) > 0) return { node_exporter: true, looks_like: null }
    const names = (await client.query(`count by (__name__) ({${sel}})`)).map((r) => r.metric.__name__ ?? "")
    const hit = KNOWN_EXPORTERS.find(([prefix]) => names.some((n) => n.startsWith(prefix)))
    return { node_exporter: false, looks_like: hit ? { job: hit[1], exporter: hit[2] } : null }
  } catch {
    return null
  }
}

const escape = (v: string) => v.replace(/(["\\])/g, "\\$1")

async function nodePreview(client: PromClient, instance: string): Promise<NodePreview> {
  const sel = `instance="${instance.replace(/(["\\])/g, "\\$1")}"`
  const one = async (expr: string) => {
    try {
      const res = await client.query(expr)
      return res.length ? sampleValue(res[0].value) : null
    } catch {
      return null
    }
  }
  const [cpu, mem, disk, uptime] = await Promise.all([
    one(`100 * (1 - avg(rate(node_cpu_seconds_total{${sel},mode="idle"}[2m])))`),
    one(`100 * (1 - node_memory_MemAvailable_bytes{${sel}} / node_memory_MemTotal_bytes{${sel}})`),
    one(
      `max(100 * (1 - node_filesystem_avail_bytes{${sel},fstype!~"tmpfs|overlay|squashfs|ramfs"} / node_filesystem_size_bytes{${sel},fstype!~"tmpfs|overlay|squashfs|ramfs"}))`,
    ),
    one(`time() - node_boot_time_seconds{${sel}}`),
  ])
  return { cpu_pct: cpu, mem_pct: mem, disk_pct: disk, uptime_seconds: uptime }
}

export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const blocked = databaseRequired()
  if (blocked) return blocked
  const { id } = await params
  const target = await getDb().target.findUnique({ where: { id } })
  if (!target) return fail(404, "not_found", "Target not found")

  const base: TargetStatusResponse = {
    id,
    status: "pending",
    discovered: false,
    last_error: null,
    last_scrape: null,
    scrape_url: null,
    instance: null,
    data_source: null,
    preview: null,
    exporter_check: null,
  }

  const resolved = await resolvePrometheus(target.data_source_id)
  if (!resolved) return ok({ ...base, prometheus_error: "No Prometheus data source" })
  base.data_source = { id: resolved.ds.id, name: resolved.ds.name }

  let active
  try {
    active = await resolved.client.targets()
  } catch (err) {
    return ok({ ...base, prometheus_error: err instanceof Error ? err.message : String(err) })
  }

  const matches = matchActiveTargets(active, target.address, target.job)
  const t = matches.find((m) => m.labels?.montic_managed === "true") ?? matches[0]
  if (!t) return ok(base)

  const lastScrape = t.lastScrape && !t.lastScrape.startsWith("0001") ? t.lastScrape : null
  const status = t.health === "up" ? "up" : t.health === "down" ? "down" : "pending"
  const instance = t.labels?.instance ?? target.address
  const check = status === "up" && target.job === "node" ? await exporterCheck(resolved.client, target.job, instance) : null
  return ok<TargetStatusResponse>({
    ...base,
    status,
    discovered: true,
    last_error: t.lastError || null,
    last_scrape: lastScrape,
    scrape_url: t.scrapeUrl,
    instance,
    exporter_check: check,
    preview:
      status === "up" && target.job === "node" && check?.node_exporter !== false
        ? await nodePreview(resolved.client, instance)
        : null,
  })
})
