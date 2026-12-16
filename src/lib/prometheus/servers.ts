import {
  exportersFor,
  hostOf,
  summarizeServers,
  type ServerDTO,
  type ServerExporter,
  type ServersResponse,
} from "@/lib/mock/servers"
import type { TimeRange } from "@/lib/search-params"
import type { DataSourceDTO } from "@/lib/server/data-sources"
import { rangeWindow } from "@/lib/time-range"
import { FRESH_UNAME, sampleValue, type PromActiveTarget, type PromClient, type PromVectorItem } from "./client"
import { indexManaged, managedTargets, matchManaged } from "./targets"

const IGNORED_FS = "tmpfs|devtmpfs|overlay|squashfs|ramfs|nsfs|autofs|fuse.lxcfs|rootfs|tracefs|cgroup2?|proc|sysfs"
const IGNORED_NET = "lo|veth.*|docker.*|br-.*"

const CPU = `100 * (1 - avg by (job, instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])))`

const QUERIES = {
  unameNow: FRESH_UNAME,
  unameDay: "last_over_time(node_uname_info[1d])",
  osInfo: "last_over_time(node_os_info[1d])",
  cpu: CPU,
  memTotal: "node_memory_MemTotal_bytes",
  memAvail: "node_memory_MemAvailable_bytes",
  fsSize: `node_filesystem_size_bytes{fstype!~"${IGNORED_FS}"}`,
  fsAvail: `node_filesystem_avail_bytes{fstype!~"${IGNORED_FS}"}`,
  load1: "node_load1",
  uptime: "time() - node_boot_time_seconds",
  rx: `sum by (job, instance) (rate(node_network_receive_bytes_total{device!~"${IGNORED_NET}"}[5m])) * 8 / 1e6`,
  tx: `sum by (job, instance) (rate(node_network_transmit_bytes_total{device!~"${IGNORED_NET}"}[5m])) * 8 / 1e6`,
} as const

type QueryName = keyof typeof QUERIES

const key = (job: string | undefined, instance: string | undefined) => `${job ?? ""}|${instance ?? ""}`
const keyOf = (item: { metric: Record<string, string> }) => key(item.metric.job, item.metric.instance)

function byKey(items: PromVectorItem[]) {
  const map = new Map<string, number>()
  for (const it of items) {
    const v = sampleValue(it.value)
    if (v !== null) map.set(keyOf(it), v)
  }
  return map
}

function labelsByKey(items: PromVectorItem[]) {
  const map = new Map<string, Record<string, string>>()
  for (const it of items) if (!map.has(keyOf(it))) map.set(keyOf(it), it.metric)
  return map
}

function pickDisks(size: PromVectorItem[], avail: PromVectorItem[]) {
  const availMap = new Map<string, number>()
  for (const it of avail) {
    const v = sampleValue(it.value)
    if (v !== null) availMap.set(`${keyOf(it)}|${it.metric.mountpoint}|${it.metric.device}`, v)
  }
  const best = new Map<string, { mount: string; size: number; avail: number }>()
  for (const it of size) {
    const s = sampleValue(it.value)
    const a = availMap.get(`${keyOf(it)}|${it.metric.mountpoint}|${it.metric.device}`)
    if (s === null || s <= 0 || a === undefined) continue
    const k = keyOf(it)
    const cur = best.get(k)
    const mount = it.metric.mountpoint ?? ""
    const candidate = { mount, size: s, avail: a }
    if (!cur) best.set(k, candidate)
    else if (cur.mount !== "/" && (mount === "/" || s > cur.size)) best.set(k, candidate)
  }
  return best
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const promString = (s: string) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')

const round = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10 ** digits) / 10 ** digits

const NEVER = "0001-01-01"

export async function getServersOverview(
  client: PromClient,
  range: TimeRange,
  ds: DataSourceDTO,
): Promise<Omit<ServersResponse, "data_source">> {
  const [unameNow, unameDay, active, managed] = await Promise.all([
    client.query(QUERIES.unameNow),
    client.query(QUERIES.unameDay),
    client.targets(),
    managedTargets(ds),
  ])
  const managedByKey = indexManaged(managed)

  const unameNowKeys = new Set(unameNow.map(keyOf))
  const info = labelsByKey(unameDay)
  for (const [k, labels] of labelsByKey(unameNow)) info.set(k, labels)
  const pools = new Set([...unameNow, ...unameDay].map((it) => it.metric.job).filter(Boolean))

  const targetsByKey = new Map<string, PromActiveTarget>()
  for (const t of active) {
    const job = t.labels.job ?? t.scrapePool
    if (pools.has(job) || pools.has(t.scrapePool)) targetsByKey.set(key(job, t.labels.instance), t)
  }

  const scraped = active.map((t) => ({
    job: t.labels.job ?? t.scrapePool,
    instance: t.labels.instance ?? t.discoveredLabels.__address__ ?? t.scrapeUrl,
    state: (t.health === "up" ? "up" : t.health === "down" ? "down" : "unknown") as ServerExporter["state"],
  }))

  const keys = new Set<string>([...targetsByKey.keys(), ...unameNowKeys])
  if (keys.size === 0) return { summary: summarizeServers([]), servers: [], targets_total: active.length }

  const { start, end, step } = rangeWindow(range)
  const names = Object.keys(QUERIES).filter((n) => !n.startsWith("uname")) as Exclude<QueryName, "unameNow" | "unameDay">[]
  const [settled, cpuRange] = await Promise.all([
    Promise.allSettled(names.map((n) => client.query(QUERIES[n]))),
    client.queryRange(CPU, { start, end, step }).catch(() => []),
  ])
  const r = Object.fromEntries(
    names.map((n, i) => [n, settled[i].status === "fulfilled" ? settled[i].value : []]),
  ) as Record<(typeof names)[number], PromVectorItem[]>

  const cpu = byKey(r.cpu)
  const memTotal = byKey(r.memTotal)
  const memAvail = byKey(r.memAvail)
  const load1 = byKey(r.load1)
  const uptime = byKey(r.uptime)
  const rx = byKey(r.rx)
  const tx = byKey(r.tx)
  const os = labelsByKey(r.osInfo)
  const disks = pickDisks(r.fsSize, r.fsAvail)
  const history = new Map<string, number[]>()
  for (const s of cpuRange) {
    history.set(
      keyOf(s),
      s.values.map((v) => round(sampleValue(v))).filter((v): v is number => v !== null),
    )
  }

  const statusOf = (k: string): "up" | "down" => {
    const t = targetsByKey.get(k)
    if (!t) return unameNowKeys.has(k) ? "up" : "down"
    if (t.health === "down") return "down"
    if (t.health === "up") return "up"
    return unameNowKeys.has(k) ? "up" : "down"
  }

  const downKeys = [...keys].filter((k) => statusOf(k) === "down")
  const lastSeen = new Map<string, number>()
  if (downKeys.length) {
    const instances = [...new Set(downKeys.map((k) => k.slice(k.indexOf("|") + 1)))]
    const re = promString(instances.map(escapeRegex).join("|"))
    try {
      const res = await client.query(
        `max by (job, instance) (max_over_time(timestamp(up{instance=~"${re}"} == 1)[1d:1m]))`,
      )
      for (const [k, v] of byKey(res)) lastSeen.set(k, v)
    } catch {
    }
  }

  const servers: ServerDTO[] = [...keys].map((k) => {
    const sep = k.indexOf("|")
    const job = k.slice(0, sep)
    const instance = k.slice(sep + 1)
    const uname = info.get(k)
    const osLabels = os.get(k)
    const t = targetsByKey.get(k)
    const status = statusOf(k)
    const up = status === "up"
    const host = hostOf(instance)
    const total = memTotal.get(k) ?? null
    const avail = memAvail.get(k) ?? null
    const disk = disks.get(k)
    const hist = history.get(k) ?? []
    const lastScrape = t?.lastScrape && !t.lastScrape.startsWith(NEVER) ? new Date(t.lastScrape).toISOString() : null
    const seen = lastSeen.get(k)
    const row = matchManaged(managedByKey, job, instance, t?.discoveredLabels.__address__).row

    return {
      key: k,
      job,
      instance,
      name: row?.display_name?.trim() || uname?.nodename || host,
      host,
      os:
        osLabels?.pretty_name ||
        [uname?.sysname, uname?.release].filter(Boolean).join(" ") ||
        "unknown os",
      status,
      cpu: up ? round(cpu.get(k)) : null,
      mem: up && total && avail !== null ? round((1 - avail / total) * 100) : null,
      disk: up && disk ? round((1 - disk.avail / disk.size) * 100) : null,
      mem_used_bytes: up && total && avail !== null ? total - avail : null,
      mem_total_bytes: up ? total : null,
      disk_used_bytes: up && disk ? disk.size - disk.avail : null,
      disk_total_bytes: up && disk ? disk.size : null,
      disk_mount: up && disk ? disk.mount : null,
      load1: up ? round(load1.get(k), 2) : null,
      uptime_seconds: up ? round(uptime.get(k), 0) : null,
      rx_mbps: up ? round(rx.get(k)) : null,
      tx_mbps: up ? round(tx.get(k)) : null,
      cpu_history: hist,
      cpu_peak: hist.length ? Math.max(...hist) : null,
      last_seen: up ? lastScrape : seen ? new Date(seen * 1000).toISOString() : null,
      last_scrape: lastScrape,
      error: up ? null : t?.lastError || "target not scraped",
      managed_id: row?.id ?? null,
      exporters: exportersFor({ job, instance }, scraped),
    }
  })

  servers.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return { summary: summarizeServers(servers), servers, targets_total: active.length }
}
