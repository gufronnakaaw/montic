

export type ServerStatus = "up" | "down"

export type ServerExporter = {
  job: string
  instance: string
  state: "up" | "down" | "unknown"
}

export type ServerRef = { name: string; job: string; instance: string }

export type ServerDTO = {
  key: string
  job: string
  instance: string
  name: string
  host: string
  os: string
  status: ServerStatus
  cpu: number | null
  mem: number | null
  disk: number | null
  mem_used_bytes: number | null
  mem_total_bytes: number | null
  disk_used_bytes: number | null
  disk_total_bytes: number | null
  disk_mount: string | null
  load1: number | null
  uptime_seconds: number | null
  rx_mbps: number | null
  tx_mbps: number | null
  cpu_history: number[]
  cpu_peak: number | null
  last_seen: string | null
  last_scrape: string | null
  error: string | null
  managed_id: string | null
  exporters: ServerExporter[]
}

export type ServersSummaryDTO = {
  total: number
  up: number
  down: number
  avg_cpu: number | null
  avg_mem: number | null
  disk_used_bytes: number
  disk_total_bytes: number
}

export type ServersResponse = {
  data_source: { id: string; name: string; url: string } | null
  summary: ServersSummaryDTO
  servers: ServerDTO[]
  targets_total: number
}

export function hostOf(instance: string): string {
  const s = instance.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/\/.*$/, "")
  const v6 = s.match(/^\[([^\]]+)\](?::\d+)?$/)
  if (v6) return v6[1]
  return s.replace(/:\d+$/, "")
}

export function portOf(instance: string): string | null {
  return instance.match(/:(\d+)(?:\/|$)/)?.[1] ?? null
}

const D = 86400
const H = 3600

export function formatUptime(s: number | null): string {
  if (s === null) return "—"
  const d = Math.floor(s / D)
  const h = Math.floor((s % D) / H)
  if (d === 0) {
    const m = Math.floor((s % H) / 60)
    return `${h}h ${m}m`
  }
  return `${d}d ${h}h`
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return "—"
  const units = ["B", "KB", "MB", "GB", "TB", "PB"]
  let v = bytes
  let i = 0
  while (v >= 1000 && i < units.length - 1) {
    v /= 1000
    i++
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`
}

export function formatMbps(v: number | null): string {
  if (v === null) return "–"
  if (v >= 100) return String(Math.round(v))
  if (v >= 10) return v.toFixed(0)
  return v.toFixed(1)
}

export function summarizeServers(servers: ServerDTO[]): ServersSummaryDTO {
  const up = servers.filter((n) => n.status === "up")
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null)
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null
  }
  return {
    total: servers.length,
    up: up.length,
    down: servers.length - up.length,
    avg_cpu: avg(up.map((n) => n.cpu)),
    avg_mem: avg(up.map((n) => n.mem)),
    disk_used_bytes: up.reduce((a, n) => a + (n.disk_used_bytes ?? 0), 0),
    disk_total_bytes: up.reduce((a, n) => a + (n.disk_total_bytes ?? 0), 0),
  }
}

const GB = 1e9

type Demo = {
  instance: string
  name: string
  os: string
  cpu: number | null
  mem: number | null
  memTotalGb?: number
  disk: number | null
  diskTotalGb?: number
  load1: number | null
  uptime: number | null
  rx: number | null
  tx: number | null
  history: number[]
  down?: { lastSeenAgo: number; error: string }
}

const DEMO: Demo[] = [
  {
    instance: "prod-01:9100", name: "prod-01", os: "Ubuntu 24.04 LTS",
    cpu: 42.8, mem: 68.1, memTotalGb: 32, disk: 54.3, diskTotalGb: 500, load1: 1.42, uptime: 23 * D + 4 * H, rx: 96, tx: 32,
    history: [40, 41, 41, 40, 42, 45, 49, 52, 51, 53, 54, 53, 55, 56, 58, 55, 54, 52, 53, 51, 50, 48, 46, 44, 43, 42, 43, 44, 42, 43],
  },
  {
    instance: "prod-02:9100", name: "prod-02", os: "Ubuntu 24.04 LTS",
    cpu: 27.4, mem: 52.6, memTotalGb: 32, disk: 38.9, diskTotalGb: 500, load1: 0.86, uptime: 23 * D + 4 * H, rx: 41, tx: 18,
    history: [28, 29, 29, 28, 28, 27, 28, 27, 26, 26, 25, 25, 26, 27, 29, 28, 27, 27, 28, 30, 31, 33, 34, 32, 31, 30, 29, 28, 29, 28],
  },
  {
    instance: "prod-03:9100", name: "prod-03", os: "Debian GNU/Linux 12 (bookworm)",
    cpu: 71.3, mem: 83.4, memTotalGb: 16, disk: 47.0, diskTotalGb: 500, load1: 3.87, uptime: 9 * D + 17 * H, rx: 128, tx: 64,
    history: [78, 77, 76, 75, 74, 75, 74, 72, 70, 66, 64, 63, 62, 65, 68, 69, 68, 66, 67, 68, 69, 70, 71, 72, 74, 76, 78, 79, 77, 78],
  },
  {
    instance: "db-primary:9100", name: "db-primary", os: "Ubuntu 22.04.4 LTS",
    cpu: 35.1, mem: 74.8, memTotalGb: 64, disk: 86.2, diskTotalGb: 1000, load1: 1.12, uptime: 41 * D + 2 * H, rx: 22, tx: 57,
    history: [36, 35, 34, 33, 32, 32, 34, 35, 33, 34, 39, 44, 45, 46, 44, 43, 46, 48, 49, 46, 44, 45, 47, 46, 44, 42, 40, 39, 38, 36],
  },
  {
    instance: "edge-lb:9100", name: "edge-lb", os: "Alpine Linux v3.20",
    cpu: 12.6, mem: 31.2, memTotalGb: 8, disk: 22.5, diskTotalGb: 500, load1: 0.31, uptime: 64 * D + 9 * H, rx: 212, tx: 198,
    history: [11, 12, 12, 13, 14, 15, 16, 17, 16, 17, 18, 19, 18, 17, 18, 17, 16, 15, 14, 14, 13, 12, 11, 12, 13, 12, 11, 12, 13, 12],
  },
  {
    instance: "192.168.1.20:9100", name: "homelab", os: "Proxmox VE 8",
    cpu: null, mem: null, disk: null, load1: null, uptime: null, rx: null, tx: null, history: [],
    down: { lastSeenAgo: 2 * H, error: "connection refused" },
  },
]

type Scraped = { job: string; instance: string; state: ServerExporter["state"] }

const hostKey = (instance: string) => hostOf(instance).toLowerCase()

export function exportersFor(server: { job: string; instance: string }, scraped: Scraped[]): ServerExporter[] {
  const host = hostKey(server.instance)
  return scraped
    .filter((t) => hostKey(t.instance) === host && !(t.job === server.job && t.instance === server.instance))
    .map((t) => ({ job: t.job, instance: t.instance, state: t.state }))
    .sort((a, b) => Number(portOf(a.instance) ?? 0) - Number(portOf(b.instance) ?? 0) || a.job.localeCompare(b.job))
}

export function serverRefs(servers: ServerRef[]) {
  const map = new Map<string, ServerRef>()
  for (const s of servers) {
    const k = hostKey(s.instance)
    if (!map.has(k)) map.set(k, { name: s.name, job: s.job, instance: s.instance })
  }
  return (instance: string) => map.get(hostKey(instance)) ?? null
}

export function demoServers(now = Date.now(), scraped: Scraped[] = []): ServerDTO[] {
  return DEMO.map((d): ServerDTO => {
    const pct = (p: number | null, totalGb?: number) => (p === null || !totalGb ? null : (p / 100) * totalGb * GB)
    return {
      key: `node|${d.instance}`,
      job: "node",
      instance: d.instance,
      name: d.name,
      host: hostOf(d.instance),
      os: d.os,
      status: d.down ? "down" : "up",
      cpu: d.cpu,
      mem: d.mem,
      disk: d.disk,
      mem_used_bytes: pct(d.mem, d.memTotalGb),
      mem_total_bytes: d.memTotalGb ? d.memTotalGb * GB : null,
      disk_used_bytes: pct(d.disk, d.diskTotalGb),
      disk_total_bytes: d.diskTotalGb ? d.diskTotalGb * GB : null,
      disk_mount: d.disk === null ? null : "/",
      load1: d.load1,
      uptime_seconds: d.uptime,
      rx_mbps: d.rx,
      tx_mbps: d.tx,
      cpu_history: d.history,
      cpu_peak: d.history.length ? Math.max(...d.history) : null,
      last_seen: d.down ? new Date(now - d.down.lastSeenAgo * 1000).toISOString() : null,
      last_scrape: new Date(now - 4000).toISOString(),
      error: d.down?.error ?? null,
      managed_id: null,
      exporters: exportersFor({ job: "node", instance: d.instance }, scraped),
    }
  })
}
