import type {
  CpuModeSeries,
  DiskMountStat,
  OverviewResponse,
  OverviewServerOption,
  OverviewTarget,
  OverviewTargets,
  Sample,
} from "@/app/api/overview/types"
import { hostOf } from "@/lib/mock/servers"
import type { TimeRange } from "@/lib/search-params"
import { rangeWindow } from "@/lib/time-range"
import { FRESH_UNAME, sampleValue, type PromActiveTarget, type PromClient, type PromMatrixItem, type PromVectorItem } from "./client"


export function escapeLabel(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")
}

const DEVICE_EXCLUDE = 'device!~"lo|veth.*|docker.*|br-.*"'
const FSTYPE_EXCLUDE = 'fstype!~"tmpfs|overlay|squashfs|devtmpfs|ramfs|nsfs|autofs|fuse.lxcfs"'
const SLOW_SCRAPE_SEC = 0.2
const MAX_TARGETS = 6
const MAX_EXTRA_MOUNTS = 3

function toSamples(item: PromMatrixItem | undefined, scale = 1): Sample[] {
  if (!item) return []
  const out: Sample[] = []
  for (const s of item.values) {
    const v = sampleValue(s)
    if (v !== null) out.push({ t: s[0], value: round(v * scale) })
  }
  return out
}

function round(v: number, digits = 4) {
  const f = 10 ** digits
  return Math.round(v * f) / f
}

function first(items: PromVectorItem[]): number | null {
  return items.length ? sampleValue(items[0].value) : null
}

function byLabel(items: PromVectorItem[], label: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const it of items) {
    const key = it.metric[label]
    const v = sampleValue(it.value)
    if (key !== undefined && v !== null) out.set(key, v)
  }
  return out
}

function addSeries(a: Sample[], b: Sample[]): Sample[] {
  const bm = new Map(b.map((s) => [s.t, s.value]))
  return a.map((s) => ({ t: s.t, value: round(s.value + (bm.get(s.t) ?? 0)) }))
}

function dur(seconds: number) {
  return `${Math.round(seconds)}s`
}

export function rateWindow(step: number) {
  return Math.max(120, step + 30)
}


export async function listServerOptions(client: PromClient): Promise<OverviewServerOption[]> {
  const [uname, up, fresh, active] = await Promise.all([
    client.query("last_over_time(node_uname_info[1d])"),
    client.query("up").catch(() => []),
    client.query(FRESH_UNAME),
    client.targets().catch(() => null),
  ])
  const current =
    active &&
    new Set([
      ...fresh.map((u) => `${u.metric.job}|${u.metric.instance}`),
      ...active.map((t) => `${t.labels.job ?? t.scrapePool}|${t.labels.instance}`),
    ])
  const health = new Map<string, number | null>()
  for (const u of up) health.set(`${u.metric.job}|${u.metric.instance}`, sampleValue(u.value))
  const seen = new Map<string, OverviewServerOption>()
  for (const u of uname) {
    const { job, instance } = u.metric
    if (!job || !instance) continue
    const key = `${job}|${instance}`
    if (seen.has(key) || (current && !current.has(key))) continue
    const v = health.get(key)
    seen.set(key, {
      job,
      instance,
      name: u.metric.nodename || hostOf(instance),
      state: v === 1 ? "up" : v === 0 ? "down" : "unknown",
    })
  }
  return [...seen.values()].sort(
    (a, b) =>
      Number(b.job === "node") - Number(a.job === "node") ||
      a.job.localeCompare(b.job) ||
      a.name.localeCompare(b.name, undefined, { numeric: true }),
  )
}

export function pickServer(servers: OverviewServerOption[], job?: string | null, instance?: string | null) {
  return (
    servers.find((s) => s.job === job && s.instance === instance) ??
    servers.find((s) => s.instance === instance) ??
    servers.find((s) => s.job === job && s.state === "up") ??
    servers.find((s) => s.state === "up") ??
    servers[0] ??
    null
  )
}


function targetHealth(t: PromActiveTarget): OverviewTarget["health"] {
  if (t.health !== "up") return "down"
  return t.lastScrapeDuration > SLOW_SCRAPE_SEC ? "slow" : "up"
}

const HEALTH_ORDER = { down: 0, slow: 1, up: 2 } as const

export function summarizeTargets(
  active: PromActiveTarget[],
  preferredJob: string | null,
  prometheusVersion: string | null,
  now = Date.now(),
): OverviewTargets {
  const items: (OverviewTarget & { preferred: boolean })[] = active.map((t) => {
    const last = Date.parse(t.lastScrape)
    const neverScraped = !Number.isFinite(last) || last <= 0
    return {
      endpoint: t.labels.instance ?? t.scrapeUrl,
      job: t.labels.job ?? t.scrapePool,
      health: targetHealth(t),
      last_scrape_sec: neverScraped ? null : Math.max(0, Math.round((now - last) / 1000)),
      duration_ms: Math.round(t.lastScrapeDuration * 1000),
      error: t.lastError || null,
      preferred: preferredJob !== null && t.scrapePool === preferredJob,
    }
  })
  items.sort(
    (a, b) =>
      Number(b.preferred) - Number(a.preferred) ||
      HEALTH_ORDER[a.health] - HEALTH_ORDER[b.health] ||
      a.job.localeCompare(b.job) ||
      a.endpoint.localeCompare(b.endpoint, undefined, { numeric: true }),
  )

  const intervals = active.filter((t) => !preferredJob || t.scrapePool === preferredJob).map((t) => t.scrapeInterval)
  const scrapeInterval = intervals.find(Boolean) ?? active.find((t) => t.scrapeInterval)?.scrapeInterval ?? null

  return {
    items: items.slice(0, MAX_TARGETS).map(({ preferred: _p, ...rest }) => (void _p, rest)),
    up: active.filter((t) => t.health === "up").length,
    down: active.filter((t) => t.health === "down").length,
    total: active.length,
    prometheus_version: prometheusVersion,
    scrape_interval: scrapeInterval,
  }
}


type Base = Pick<OverviewResponse, "data_source">

export async function fetchOverview(
  client: PromClient,
  params: { job?: string | null; instance?: string | null; range: TimeRange },
  base: Base,
): Promise<OverviewResponse> {
  const { start, end, step, seconds } = rangeWindow(params.range)
  const w = dur(rateWindow(step))

  let job = params.job || null
  let instance = params.instance || null
  if (!job || !instance) {
    const picked = pickServer(await listServerOptions(client), job, instance)
    job = picked?.job ?? null
    instance = picked?.instance ?? null
  }

  const empty = emptyOverview({ ...base, job, instance, range: params.range, step, start, end })
  if (!job || !instance) {
    const [targets, info] = await Promise.allSettled([client.targets(), client.buildInfo()])
    return {
      ...empty,
      instance_found: false,
      targets: summarizeTargets(
        targets.status === "fulfilled" ? targets.value : [],
        null,
        info.status === "fulfilled" ? info.value.version : null,
      ),
    }
  }

  const sel = `job="${escapeLabel(job)}",instance="${escapeLabel(instance)}"`
  const range = { start, end, step }

  const cpuQuery = `avg by (mode) (rate(node_cpu_seconds_total{${sel}}[${w}])) * 100`
  const memFree = `node_memory_MemFree_bytes{${sel}}`
  const memReclaimable =
    `node_memory_Buffers_bytes{${sel}} + node_memory_Cached_bytes{${sel}}` +
    ` + (node_memory_SReclaimable_bytes{${sel}} or ${memFree} * 0)`
  const memPctQuery = `100 * (1 - (${memFree} + ${memReclaimable}) / node_memory_MemTotal_bytes{${sel}})`
  const rxQuery = `rate(node_network_receive_bytes_total{${sel},${DEVICE_EXCLUDE}}[${w}]) * 8`
  const txQuery = `rate(node_network_transmit_bytes_total{${sel},${DEVICE_EXCLUDE}}[${w}]) * 8`

  const [
    uname,
    cpuModes,
    memPct,
    rxRange,
    txRange,
    cpuNow,
    cores,
    load1,
    memNow,
    fsNow,
    fsGrowth,
    rxNow,
    txNow,
    extras,
  ] = await Promise.all([
    client.query(`node_uname_info{${sel}}`),
    client.queryRange(cpuQuery, range),
    client.queryRange(memPctQuery, range),
    client.queryRange(rxQuery, range),
    client.queryRange(txQuery, range),
    client.query(`100 * (1 - avg(rate(node_cpu_seconds_total{${sel},mode="idle"}[2m])))`),
    client.query(`count(node_cpu_seconds_total{${sel},mode="idle"})`),
    client.query(`node_load1{${sel}}`),
    client.query(
      `{__name__=~"node_memory_(MemTotal|MemFree|Buffers|Cached|SReclaimable|SwapTotal|SwapFree)_bytes",${sel}}`,
    ),
    client.query(`{__name__=~"node_filesystem_(size|avail)_bytes",${sel},${FSTYPE_EXCLUDE}}`),
    client.query(`-deriv(node_filesystem_avail_bytes{${sel},${FSTYPE_EXCLUDE}}[${dur(seconds)}]) * 86400`),
    client.query(`rate(node_network_receive_bytes_total{${sel},${DEVICE_EXCLUDE}}[2m]) * 8`),
    client.query(`rate(node_network_transmit_bytes_total{${sel},${DEVICE_EXCLUDE}}[2m]) * 8`),
    Promise.allSettled([client.targets(), client.buildInfo()]),
  ])

  const [targetsRes, infoRes] = extras
  const targets = summarizeTargets(
    targetsRes.status === "fulfilled" ? targetsRes.value : [],
    job,
    infoRes.status === "fulfilled" ? infoRes.value.version : null,
  )

  if (uname.length === 0) {
    return { ...empty, instance_found: false, targets }
  }

  const modes = new Map(cpuModes.map((s) => [s.metric.mode, s]))
  const idle = toSamples(modes.get("idle"))
  const cpuSpark = idle.map((s) => ({ t: s.t, value: round(Math.max(0, 100 - s.value), 3) }))
  const cpuPercent = first(cpuNow)
  const cpuSeries: CpuModeSeries[] = ["user", "system", "iowait"].map((mode) => ({
    mode,
    samples: toSamples(modes.get(mode)),
  }))

  const mem = byLabel(memNow, "__name__")
  const m = (k: string) => mem.get(`node_memory_${k}_bytes`) ?? null
  const total = m("MemTotal")
  const free = m("MemFree")
  const buffers = m("Buffers")
  const cached = m("Cached") !== null ? (m("Cached") ?? 0) + (m("SReclaimable") ?? 0) : null
  const used =
    total !== null && free !== null ? Math.max(0, total - free - (buffers ?? 0) - (cached ?? 0)) : null
  const swapTotal = m("SwapTotal")
  const swapFree = m("SwapFree")
  const memUsage = toSamples(memPct[0])
  const memPercent = total && used !== null ? round((used / total) * 100, 2) : null

  const size = new Map<string, number>()
  const avail = new Map<string, number>()
  for (const it of fsNow) {
    const v = sampleValue(it.value)
    const mount = it.metric.mountpoint
    if (v === null || !mount) continue
    const target = it.metric.__name__ === "node_filesystem_size_bytes" ? size : avail
    if (!target.has(mount)) target.set(mount, v)
  }
  const mounts: DiskMountStat[] = [...size.entries()]
    .filter(([mount, s]) => s > 0 && avail.has(mount))
    .map(([mount, s]) => {
      const usedBytes = Math.max(0, s - (avail.get(mount) ?? 0))
      return { mount, size_bytes: s, used_bytes: usedBytes, used_pct: round((usedBytes / s) * 100, 2) }
    })
    .sort((a, b) => Number(b.mount === "/") - Number(a.mount === "/") || b.size_bytes - a.size_bytes)
  const mainMount = mounts[0] ?? null
  const growth = byLabel(fsGrowth, "mountpoint")

  const rxDev = byLabel(rxNow, "device")
  const txDev = byLabel(txNow, "device")
  const devices = new Set([...rxDev.keys(), ...txDev.keys(), ...rxRange.map((s) => s.metric.device)])
  let device: string | null = null
  let best = -1
  for (const d of devices) {
    if (!d) continue
    const v = (rxDev.get(d) ?? 0) + (txDev.get(d) ?? 0)
    if (v > best) {
      best = v
      device = d
    }
  }
  const rx = toSamples(rxRange.find((s) => s.metric.device === device))
  const tx = toSamples(txRange.find((s) => s.metric.device === device))
  const rxCurrent = device ? (rxDev.get(device) ?? null) : null
  const txCurrent = device ? (txDev.get(device) ?? null) : null
  const peak = rx.reduce<Sample | null>((p, s) => (!p || s.value > p.value ? s : p), null)

  return {
    ...empty,
    instance_found: true,
    nodename: uname[0].metric.nodename ?? null,
    stats: {
      cpu: {
        percent: cpuPercent !== null ? round(cpuPercent, 2) : null,
        delta: cpuPercent !== null && cpuSpark.length ? round(cpuPercent - cpuSpark[0].value, 2) : null,
        cores: first(cores),
        load1: first(load1),
        spark: cpuSpark,
      },
      memory: {
        percent: memPercent,
        delta: memPercent !== null && memUsage.length ? round(memPercent - memUsage[0].value, 2) : null,
        used_bytes: used,
        total_bytes: total,
        spark: memUsage,
      },
      disk: {
        mount: mainMount?.mount ?? null,
        percent: mainMount?.used_pct ?? null,
        used_bytes: mainMount?.used_bytes ?? null,
        size_bytes: mainMount?.size_bytes ?? null,
        growth_bytes_per_day: mainMount ? (growth.get(mainMount.mount) ?? null) : null,
        mounts: mounts.slice(0, MAX_EXTRA_MOUNTS + 1),
      },
      network: {
        bps: rxCurrent !== null || txCurrent !== null ? (rxCurrent ?? 0) + (txCurrent ?? 0) : null,
        rx_bps: rxCurrent,
        tx_bps: txCurrent,
        device,
        spark: addSeries(rx, tx),
      },
    },
    cpu_by_mode: { query: cpuQuery, series: cpuSeries },
    memory: {
      query: `{__name__=~"node_memory_(MemTotal|MemFree|Buffers|Cached|SReclaimable)_bytes",instance="${escapeLabel(instance)}"}`,
      total_bytes: total,
      used_bytes: used,
      cached_bytes: cached,
      buffers_bytes: buffers,
      free_bytes: free,
      swap_used_bytes: swapTotal !== null && swapFree !== null ? Math.max(0, swapTotal - swapFree) : null,
      swap_total_bytes: swapTotal,
      usage: memUsage,
    },
    network: {
      device,
      rx,
      tx,
      rx_current: rxCurrent,
      tx_current: txCurrent,
      peak_rx: peak,
      query: device
        ? `rate(node_network_receive_bytes_total{instance="${escapeLabel(instance)}",device="${escapeLabel(device)}"}[${w}]) * 8`
        : rxQuery,
    },
    targets,
  }
}

export function emptyOverview(
  p: Base & Pick<OverviewResponse, "job" | "instance" | "range" | "step" | "start" | "end">,
): OverviewResponse {
  return {
    ...p,
    nodename: null,
    instance_found: false,
    stats: {
      cpu: { percent: null, delta: null, cores: null, load1: null, spark: [] },
      memory: { percent: null, delta: null, used_bytes: null, total_bytes: null, spark: [] },
      disk: { mount: null, percent: null, used_bytes: null, size_bytes: null, growth_bytes_per_day: null, mounts: [] },
      network: { bps: null, rx_bps: null, tx_bps: null, device: null, spark: [] },
    },
    cpu_by_mode: { query: "", series: [] },
    memory: {
      query: "",
      total_bytes: null,
      used_bytes: null,
      cached_bytes: null,
      buffers_bytes: null,
      free_bytes: null,
      swap_used_bytes: null,
      swap_total_bytes: null,
      usage: [],
    },
    network: { device: null, rx: [], tx: [], rx_current: null, tx_current: null, peak_rx: null, query: "" },
    targets: { items: [], up: 0, down: 0, total: 0, prometheus_version: null, scrape_interval: null },
  }
}
