import type { ExploreInstantSeries, ExploreLabels, ExploreRangeSeries, MetricInfo } from "@/lib/explore"
import type { ExploreParams } from "@/lib/prometheus/explore"
import { rangeWindow, stepForRange } from "@/lib/time-range"

const INSTANCES = [
  ["prod-01:9100", 62, 14],
  ["prod-02:9100", 48, 10],
  ["db-primary:9100", 37, 9],
  ["edge-lb:9100", 26, 7],
  ["k8s-prod:9100", 21, 6],
  ["pi-4:9100", 10, 4],
] as const

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

function scaleFor(query: string) {
  if (/bytes/.test(query) && !/\/|\*\s*100/.test(query)) return 1e6
  if (/^\s*up\b|==/.test(query)) return 0
  return 1
}

function valueAt(seed: number, base: number, amp: number, t: number) {
  const a = Math.sin(t / 900 + seed) * amp * 0.6
  const b = Math.sin(t / 157 + seed * 3) * amp * 0.25
  const c = Math.sin(t / 41 + seed * 7) * amp * 0.15
  return Math.max(0, base + a + b + c)
}

function labelsFor(query: string, instance: string): ExploreLabels {
  const name = query.match(/^\s*([a-zA-Z_:][a-zA-Z0-9_:]*)\s*(\{|$)/)?.[1]
  return name ? { __name__: name, instance, job: "node" } : { instance }
}

export function mockRange(params: ExploreParams) {
  const { start, end, seconds } = rangeWindow(params.range)
  const step = stepForRange(seconds, 240)
  const scale = scaleFor(params.query)
  const seed = hash(params.query)
  const series: ExploreRangeSeries[] = INSTANCES.map(([instance, base, amp], i) => {
    const samples = []
    for (let t = start; t <= end; t += step) {
      const v = scale === 0 ? (i === 3 ? 0 : 1) : valueAt(seed % 97 + i, base, amp, t) * scale
      samples.push({ t, value: Math.round(v * 100) / 100 })
    }
    return { labels: labelsFor(params.query, instance), samples }
  })
  return { start, end, step, series, total_series: series.length }
}

export function mockInstant(params: ExploreParams) {
  const time = Math.floor(Date.now() / 1000)
  const scale = scaleFor(params.query)
  const seed = hash(params.query)
  const series: ExploreInstantSeries[] = INSTANCES.map(([instance, base, amp], i) => {
    const v = scale === 0 ? (i === 3 ? 0 : 1) : Math.round(valueAt(seed % 97 + i, base, amp, time) * scale * 100) / 100
    return { labels: labelsFor(params.query, instance), value: v, raw: String(v) }
  }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  return { time, series, total_series: series.length }
}

const METRICS: [string, MetricInfo["type"], string][] = [
  ["up", "gauge", "1 if the target is reachable, 0 otherwise."],
  ["scrape_duration_seconds", "gauge", "Duration of the scrape."],
  ["node_cpu_seconds_total", "counter", "Seconds the CPUs spent in each mode."],
  ["node_load1", "gauge", "1m load average."],
  ["node_load5", "gauge", "5m load average."],
  ["node_load15", "gauge", "15m load average."],
  ["node_memory_MemAvailable_bytes", "gauge", "Memory information field MemAvailable_bytes."],
  ["node_memory_MemTotal_bytes", "gauge", "Memory information field MemTotal_bytes."],
  ["node_memory_MemFree_bytes", "gauge", "Memory information field MemFree_bytes."],
  ["node_memory_Cached_bytes", "gauge", "Memory information field Cached_bytes."],
  ["node_memory_Buffers_bytes", "gauge", "Memory information field Buffers_bytes."],
  ["node_memory_SwapFree_bytes", "gauge", "Memory information field SwapFree_bytes."],
  ["node_memory_SwapTotal_bytes", "gauge", "Memory information field SwapTotal_bytes."],
  ["node_filesystem_avail_bytes", "gauge", "Filesystem space available to non-root users in bytes."],
  ["node_filesystem_size_bytes", "gauge", "Filesystem size in bytes."],
  ["node_filesystem_free_bytes", "gauge", "Filesystem free space in bytes."],
  ["node_disk_read_bytes_total", "counter", "The total number of bytes read successfully."],
  ["node_disk_written_bytes_total", "counter", "The total number of bytes written successfully."],
  ["node_disk_io_time_seconds_total", "counter", "Total seconds spent doing I/Os."],
  ["node_network_receive_bytes_total", "counter", "Network device statistic receive_bytes."],
  ["node_network_transmit_bytes_total", "counter", "Network device statistic transmit_bytes."],
  ["node_network_receive_errs_total", "counter", "Network device statistic receive_errs."],
  ["node_network_transmit_errs_total", "counter", "Network device statistic transmit_errs."],
  ["node_network_up", "gauge", "Value is 1 if operstate is 'up', 0 otherwise."],
  ["node_boot_time_seconds", "gauge", "Node boot time, in unixtime."],
  ["node_time_seconds", "gauge", "System time in seconds since epoch (1970)."],
  ["node_uname_info", "gauge", "Labeled system information as provided by the uname system call."],
  ["prometheus_http_requests_total", "counter", "Counter of HTTP requests."],
  ["prometheus_tsdb_head_series", "gauge", "Total number of series in the head block."],
  ["process_cpu_seconds_total", "counter", "Total user and system CPU time spent in seconds."],
  ["process_resident_memory_bytes", "gauge", "Resident memory size in bytes."],
]

export function mockSeries(metric: string): Record<string, string>[] {
  const extra: [string, string[]][] = /cpu_seconds/.test(metric)
    ? [["cpu", ["0", "1", "2", "3"]], ["mode", ["idle", "iowait", "system", "user"]]]
    : /network/.test(metric)
      ? [["device", ["eth0", "lo", "docker0"]]]
      : /filesystem/.test(metric)
        ? [["mountpoint", ["/", "/boot", "/var"]], ["fstype", ["ext4", "vfat"]]]
        : /disk/.test(metric)
          ? [["device", ["sda", "nvme0n1"]]]
          : []
  const out: Record<string, string>[] = []
  for (const [instance] of INSTANCES) {
    const combos = extra.reduce<Record<string, string>[]>(
      (acc, [k, vals]) => acc.flatMap((a) => vals.map((v) => ({ ...a, [k]: v }))),
      [{}],
    )
    for (const c of combos) out.push({ __name__: metric, instance, job: "node", ...c })
  }
  return out
}

export function mockMetrics(): MetricInfo[] {
  return METRICS.map(([name, type, help]) => ({ name, type, help }))
}
