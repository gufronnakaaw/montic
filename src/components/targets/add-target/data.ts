import type { LucideIcon } from "lucide-react"
import { Boxes, Container, Database, Globe, Plus, Radar, Server } from "lucide-react"

export type JobId = "node" | "postgres" | "nginx" | "cadvisor" | "blackbox" | "kube-state" | "custom"

export type JobDef = {
  id: JobId
  label: string
  icon: LucideIcon
  port: string
  path: string
  hint: string
  desc: string
  builtin: boolean
}

export const JOBS: JobDef[] = [
  { id: "node", label: "node", icon: Server, port: "9100", path: "/metrics", hint: ":9100", desc: "node_exporter: CPU, memory, disk and network for a host.", builtin: true },
  { id: "postgres", label: "postgres", icon: Database, port: "9187", path: "/metrics", hint: ":9187", desc: "postgres_exporter: connections, locks, replication and query stats.", builtin: true },
  { id: "nginx", label: "nginx", icon: Globe, port: "9113", path: "/metrics", hint: ":9113", desc: "nginx-prometheus-exporter: requests and connections from stub_status.", builtin: true },
  { id: "cadvisor", label: "cadvisor", icon: Container, port: "8080", path: "/metrics", hint: ":8080", desc: "cAdvisor: per-container resource usage and limits.", builtin: true },
  { id: "blackbox", label: "blackbox", icon: Radar, port: "", path: "/probe", hint: "probes URLs", desc: "blackbox_exporter: probe URLs and hosts over HTTP, TCP or ICMP.", builtin: true },
  { id: "kube-state", label: "kube-state", icon: Boxes, port: "8080", path: "/metrics", hint: ":8080", desc: "kube-state-metrics: state of Kubernetes objects.", builtin: true },
  { id: "custom", label: "Custom", icon: Plus, port: "", path: "/metrics", hint: "your job", desc: "Any exporter. Needs a one-time http_sd_configs block in prometheus.yml.", builtin: false },
]

export const MODULES = [
  { value: "http_2xx", label: "http_2xx", hint: "URL" },
  { value: "tcp_connect", label: "tcp_connect", hint: "host:port" },
  { value: "icmp", label: "icmp", hint: "host" },
]

export const INTERVALS = ["5s", "15s", "30s", "1m", "2m", "5m"].map((v) => ({ value: v, label: v }))
export const TIMEOUTS = ["3s", "5s", "10s", "15s", "30s"].map((v) => ({ value: v, label: v }))

export function toSeconds(v: string) {
  const n = parseInt(v, 10)
  return v.endsWith("m") ? n * 60 : n
}

const HOST_RE = /^(?=.{1,253}$)[a-zA-Z0-9]([a-zA-Z0-9_.-]*[a-zA-Z0-9])?$/

function validPort(p: string) {
  return /^\d{1,5}$/.test(p) && +p >= 1 && +p <= 65535
}

export function parseEndpoint(raw: string, job: JobDef, module: string): { value: string } | { error: string } {
  const t = raw.trim()
  if (!t) return { error: "Enter an endpoint." }
  if (job.id === "blackbox" && module === "http_2xx") {
    try {
      const u = new URL(t)
      if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) throw new Error()
      return { value: t }
    } catch {
      return { error: `"${t}" is not a valid http(s) URL, e.g. https://example.com.` }
    }
  }
  if (/^[a-z]+:\/\//i.test(t)) return { error: `Use host:port, not a URL (${t}).` }
  const idx = t.lastIndexOf(":")
  const host = idx === -1 ? t : t.slice(0, idx)
  const port = idx === -1 ? "" : t.slice(idx + 1)
  if (!HOST_RE.test(host)) return { error: `"${host}" is not a valid host name or IP.` }
  if (job.id === "blackbox" && module === "icmp") {
    return idx === -1 ? { value: host } : { error: "ICMP probes take a host without a port." }
  }
  if (idx === -1) {
    if (!job.port) return { error: `"${t}" needs a port, e.g. ${t}:9100.` }
    return { value: `${host}:${job.port}` }
  }
  if (!validPort(port)) return { error: `"${port}" is not a valid port (1-65535).` }
  return { value: `${host}:${port}` }
}

export function endpointHost(e: string) {
  try {
    if (/^https?:\/\//i.test(e)) return new URL(e).hostname
  } catch {}
  return e.split(":")[0]
}

export const LABEL_KEY_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/

export function labelKeyError(key: string): string | null {
  if (!key) return null
  if (key.startsWith("__")) return "Keys starting with __ are reserved by Prometheus."
  if (!LABEL_KEY_RE.test(key)) return "Use letters, digits and _, not starting with a digit."
  return null
}

export const JOB_NAME_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/

export type Config = {
  jobName: string
  job: JobDef
  endpoints: string[]
  module: string
  labels: Record<string, string>
  path: string
  scheme: "http" | "https"
  interval: string
  timeout: string
  skipTls: boolean
  basicAuth: boolean
  username: string
}

export function buildSd(c: Config) {
  const groups = (c.endpoints.length ? c.endpoints : ["<host:port>"]).map((e) => {
    const labels: Record<string, string> = {
      ...c.labels,
      __scheme__: c.scheme,
      __metrics_path__: (c.job.id === "blackbox" ? "/probe" : c.path) || "/metrics",
      __scrape_interval__: c.interval,
      __scrape_timeout__: c.timeout,
    }
    if (c.job.id === "blackbox") labels.__param_module = c.module
    labels.montic_managed = "true"
    labels.montic_name = e
    return { targets: [e], labels }
  })
  return JSON.stringify(groups, null, 2)
}

export function buildYaml(c: Config, baseUrl: string, token?: string | null) {
  const name = c.jobName || "<job>"
  const l: string[] = [
    "scrape_configs:",
    `  - job_name: ${name}`,
    "    http_sd_configs:",
    `      - url: ${baseUrl.replace(/\/+$/, "")}/api/sd/${name}`,
    "        refresh_interval: 30s",
    "        authorization:",
    `          credentials: ${token || "<MONTIC_TOKEN>"}`,
  ]
  if (c.job.id === "blackbox") {
    l.push(
      "    metrics_path: /probe",
      "    params:",
      `      module: [${c.module}]`,
      "    relabel_configs:",
      "      - source_labels: [__address__]",
      "        target_label: __param_target",
      "      - source_labels: [__param_target]",
      "        target_label: instance",
      "      - target_label: __address__",
      "        replacement: blackbox-exporter:9115",
    )
  }
  if (c.skipTls) l.push("    tls_config:", "      insecure_skip_verify: true")
  if (c.basicAuth) {
    l.push("    basic_auth:", `      username: ${c.username || "<username>"}`, "      password: <password>")
  }
  return l.join("\n")
}
