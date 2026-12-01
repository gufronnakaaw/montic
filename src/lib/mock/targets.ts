

export type ScrapeOutcome = "ok" | "slow" | "fail" | "none"

export type TargetState = "up" | "slow" | "down" | "unknown" | "pending"

export type TargetSource = "montic" | "prometheus"

export type TargetDTO = {
  key: string
  job: string
  instance: string
  scrape_url: string
  labels: Record<string, string>
  health: "up" | "down" | "unknown"
  state: TargetState
  last_error: string
  last_scrape: string | null
  last_scrape_duration: number | null
  scrape_interval: string
  scrape_timeout: string
  source: TargetSource
  managed_id: string | null
  history: ScrapeOutcome[]
  last_success: string | null
  consecutive_failures: number
  server: { name: string; job: string; instance: string } | null
}

export type TargetJobDTO = {
  job: string
  total: number
  up: number
  slow: number
  down: number
  unknown: number
  pending: number
  scrape_interval: string
  scrape_timeout: string
  metrics_path: string | null
}

export type TargetsSummaryDTO = {
  total: number
  up: number
  slow: number
  down: number
  unknown: number
  pending: number
  avg_duration_ms: number | null
  interval: string | null
  timeout: string | null
}

export type DataSourceRef = { id: string; name: string; url: string }

export type TargetsResponse = {
  data_source: DataSourceRef | null
  summary: TargetsSummaryDTO
  jobs: TargetJobDTO[]
  targets: TargetDTO[]
}

export const SLOW_THRESHOLD = 0.2
export const HISTORY_LENGTH = 20

export function formatAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return "never"
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

export function formatDuration(sec: number | null): string {
  if (sec === null) return "—"
  const ms = sec * 1000
  if (ms >= 10_000) return `${(ms / 1000).toFixed(1)}s`
  return `${Math.round(ms)}ms`
}

export function formatClock(iso: string | null): string {
  if (!iso) return "—"
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
}

type DemoTarget = {
  job: string
  instance: string
  labels: Record<string, string>
  ago: number
  duration: number
  health?: "up" | "down"
  error?: string
  slowAt?: number[]
  source?: "montic"
  pending?: boolean
}

const DEMO_JOBS: Record<string, { interval: string; path: string }> = {
  node: { interval: "15s", path: "/metrics" },
  cadvisor: { interval: "15s", path: "/metrics" },
  postgres: { interval: "30s", path: "/metrics" },
  nginx: { interval: "15s", path: "/metrics" },
  blackbox: { interval: "30s", path: "/probe" },
  "kube-state": { interval: "30s", path: "/metrics" },
  prometheus: { interval: "15s", path: "/metrics" },
}

const DEMO: DemoTarget[] = [
  { job: "node", instance: "prod-01:9100", labels: { env: "prod", region: "sg" }, ago: 2, duration: 0.012, source: "montic" },
  { job: "node", instance: "prod-02:9100", labels: { env: "prod", region: "sg" }, ago: 4, duration: 0.015, source: "montic" },
  { job: "node", instance: "prod-03:9100", labels: { env: "prod", region: "jkt" }, ago: 7, duration: 0.018 },
  {
    job: "node",
    instance: "192.168.1.20:9100",
    labels: { env: "home", region: "jkt" },
    ago: 9,
    duration: 10,
    health: "down",
    error: 'Get "http://192.168.1.20:9100/metrics": dial tcp 192.168.1.20:9100: connect: connection refused',
    source: "montic",
  },
  { job: "node", instance: "prod-04:9100", labels: { env: "prod", region: "sg" }, ago: 0, duration: 0, source: "montic", pending: true },
  { job: "cadvisor", instance: "prod-01:8080", labels: { env: "prod", region: "sg" }, ago: 3, duration: 0.022 },
  { job: "cadvisor", instance: "prod-02:8080", labels: { env: "prod", region: "sg" }, ago: 5, duration: 0.025 },
  { job: "postgres", instance: "db-primary:9187", labels: { env: "prod", role: "primary" }, ago: 1, duration: 0.048 },
  { job: "nginx", instance: "edge-lb:9113", labels: { env: "prod", tier: "edge" }, ago: 9, duration: 0.23, slowAt: [2, 9, 13, 16, 18, 19] },
  { job: "blackbox", instance: "https://api.example.com", labels: { env: "prod", probe: "http" }, ago: 6, duration: 0.061 },
  { job: "blackbox", instance: "https://app.example.com", labels: { env: "prod", probe: "http" }, ago: 8, duration: 0.074 },
  { job: "kube-state", instance: "k8s-prod:8080", labels: { env: "prod", cluster: "k8s-prod" }, ago: 11, duration: 0.041 },
  { job: "prometheus", instance: "localhost:9090", labels: { env: "prod" }, ago: 3, duration: 0.009 },
]

export function demoTargets(now = Date.now()): TargetDTO[] {
  const iso = (agoSec: number) => new Date(now - agoSec * 1000).toISOString()
  return DEMO.map((d, i): TargetDTO => {
    const job = DEMO_JOBS[d.job]
    const down = d.health === "down"
    const scheme = d.instance.startsWith("http") ? "" : "http://"
    const history: ScrapeOutcome[] = d.pending
      ? Array.from({ length: HISTORY_LENGTH }, () => "none")
      : Array.from({ length: HISTORY_LENGTH }, (_, j) => (down ? "fail" : d.slowAt?.includes(j) ? "slow" : "ok"))
    const state = d.pending ? "pending" : down ? "down" : d.duration > SLOW_THRESHOLD ? "slow" : "up"
    return {
      key: `${d.job}|${d.instance}`,
      job: d.job,
      instance: d.instance,
      scrape_url: d.job === "blackbox" ? `http://localhost:9115/probe?module=http_2xx&target=${encodeURIComponent(d.instance)}` : `${scheme}${d.instance}${job.path}`,
      labels: d.labels,
      health: d.pending ? "unknown" : down ? "down" : "up",
      state,
      last_error: d.error ?? "",
      last_scrape: d.pending ? null : iso(d.ago),
      last_scrape_duration: d.pending ? null : d.duration,
      scrape_interval: job.interval,
      scrape_timeout: "10s",
      source: d.source ?? "prometheus",
      managed_id: d.source ? `demo-${i}` : null,
      history,
      last_success: down ? iso(2 * 3600 + 7) : d.pending ? null : iso(d.ago),
      consecutive_failures: down ? HISTORY_LENGTH : 0,
      server: null,
    }
  })
}

export const DEMO_METRICS_PATHS: Record<string, string> = Object.fromEntries(
  Object.entries(DEMO_JOBS).map(([k, v]) => [k, v.path]),
)
