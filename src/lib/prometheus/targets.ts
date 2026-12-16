import { getDb, isDatabaseConfigured } from "@/lib/db"
import type { DataSourceDTO } from "@/lib/server/data-sources"
import {
  HISTORY_LENGTH,
  SLOW_THRESHOLD,
  type ScrapeOutcome,
  type TargetDTO,
  type TargetJobDTO,
  type TargetsResponse,
  type TargetsSummaryDTO,
  type TargetState,
} from "@/lib/mock/targets"
import { hostOf, serverRefs } from "@/lib/mock/servers"
import type { PromActiveTarget, PromClient, PromMatrixItem } from "./client"

export type ManagedRow = {
  id: string
  job: string
  address: string
  display_name: string | null
  scheme: "http" | "https"
  metrics_path: string
  scrape_interval: string | null
  scrape_timeout: string | null
  labels: unknown
}

const DEFAULT_INTERVAL = "15s"

export function parseDuration(value: string | null | undefined): number | null {
  if (!value) return null
  const re = /(\d+(?:\.\d+)?)(ms|y|w|d|h|m|s)/g
  const unit: Record<string, number> = { ms: 0.001, s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 31536000 }
  let total = 0
  let matched = false
  for (const m of value.matchAll(re)) {
    total += Number(m[1]) * unit[m[2]]
    matched = true
  }
  return matched ? total : null
}

function mode(values: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: string | null = null
  let n = 0
  for (const [v, c] of counts) if (c > n) [best, n] = [v, c]
  return best
}

export const targetKey = (job: string, instance: string) => `${job}|${instance}`

export function indexManaged(rows: ManagedRow[]) {
  const map = new Map<string, ManagedRow>()
  for (const row of rows) map.set(targetKey(row.job, row.address), row)
  return map
}

export function matchManaged(
  byKey: Map<string, ManagedRow>,
  job: string,
  instance: string,
  address: string | undefined,
) {
  const key = targetKey(job, instance)
  const managedKey = byKey.has(key) ? key : address ? targetKey(job, address) : key
  return { managedKey, row: byKey.get(managedKey) }
}

function userLabels(labels: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(labels)) {
    if (k.startsWith("__") || k === "job" || k === "instance") continue
    out[k] = v
  }
  return out
}

function stringLabels(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(value)) if (typeof v === "string") out[k] = v
  return out
}

export async function managedTargets(ds: DataSourceDTO): Promise<ManagedRow[]> {
  if (ds.source !== "db" || !isDatabaseConfigured()) return []
  try {
    return await getDb().target.findMany({
      where: { data_source_id: ds.id, enabled: true },
      select: {
        id: true,
        job: true,
        address: true,
        display_name: true,
        scheme: true,
        metrics_path: true,
        scrape_interval: true,
        scrape_timeout: true,
        labels: true,
      },
    })
  } catch (err) {
    console.error("[targets] could not read managed targets", err)
    return []
  }
}

function indexSeries(items: PromMatrixItem[]) {
  const map = new Map<string, Map<number, number>>()
  for (const s of items) {
    const job = s.metric.job
    const instance = s.metric.instance
    if (!job || !instance) continue
    const points = new Map<number, number>()
    for (const [t, v] of s.values) points.set(Math.round(t), Number(v))
    map.set(targetKey(job, instance), points)
  }
  return map
}

type History = { history: ScrapeOutcome[]; last_success: string | null; consecutive_failures: number }

function buildHistory(
  key: string,
  grid: number[],
  up: Map<string, Map<number, number>>,
  duration: Map<string, Map<number, number>>,
): History {
  const u = up.get(key)
  const d = duration.get(key)
  let lastSuccess: number | null = null
  const history = grid.map((t): ScrapeOutcome => {
    const v = u?.get(t)
    if (v === undefined || Number.isNaN(v)) return "none"
    if (v < 1) return "fail"
    lastSuccess = t
    const dur = d?.get(t)
    return dur !== undefined && dur > SLOW_THRESHOLD ? "slow" : "ok"
  })
  let consecutive = 0
  for (let i = history.length - 1; i >= 0 && history[i] === "fail"; i--) consecutive++
  return {
    history,
    last_success: lastSuccess === null ? null : new Date(lastSuccess * 1000).toISOString(),
    consecutive_failures: consecutive,
  }
}

function stateOf(t: PromActiveTarget): TargetState {
  if (t.health === "down") return "down"
  if (t.health === "unknown") return "unknown"
  return t.lastScrapeDuration > SLOW_THRESHOLD ? "slow" : "up"
}

const NEVER = "0001-01-01T00:00:00Z"

export function summarizeTargets(
  targets: TargetDTO[],
  metricsPaths: Record<string, string | null> = {},
): Pick<TargetsResponse, "summary" | "jobs"> {
  const blank = () => ({ total: 0, up: 0, slow: 0, down: 0, unknown: 0, pending: 0 })
  const summary = blank()
  const byJob = new Map<string, ReturnType<typeof blank> & { intervals: string[]; timeouts: string[] }>()
  const durations: number[] = []

  for (const t of targets) {
    summary.total++
    summary[t.state]++
    const j = byJob.get(t.job) ?? { ...blank(), intervals: [], timeouts: [] }
    j.total++
    j[t.state]++
    j.intervals.push(t.scrape_interval)
    j.timeouts.push(t.scrape_timeout)
    byJob.set(t.job, j)
    if ((t.state === "up" || t.state === "slow") && t.last_scrape_duration !== null) durations.push(t.last_scrape_duration)
  }

  const jobs: TargetJobDTO[] = [...byJob.entries()]
    .map(([job, { intervals, timeouts, ...counts }]) => ({
      job,
      ...counts,
      scrape_interval: mode(intervals) ?? DEFAULT_INTERVAL,
      scrape_timeout: mode(timeouts) ?? "10s",
      metrics_path: metricsPaths[job] ?? null,
    }))
    .sort((a, b) => a.job.localeCompare(b.job))

  const fullSummary: TargetsSummaryDTO = {
    ...summary,
    avg_duration_ms: durations.length
      ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 1000 * 10) / 10
      : null,
    interval: mode(targets.map((t) => t.scrape_interval)),
    timeout: mode(targets.map((t) => t.scrape_timeout)),
  }
  return { summary: fullSummary, jobs }
}

export async function getTargetsOverview(
  client: PromClient,
  ds: DataSourceDTO,
): Promise<Omit<TargetsResponse, "data_source">> {
  const [active, managed, uname] = await Promise.all([
    client.targets(),
    managedTargets(ds),
    client.query("last_over_time(node_uname_info[1d])").catch(() => []),
  ])
  const serverFor = serverRefs(
    uname
      .filter((u) => u.metric.instance)
      .map((u) => ({
        name: u.metric.nodename || hostOf(u.metric.instance),
        job: u.metric.job ?? "",
        instance: u.metric.instance,
      })),
  )

  const interval = mode(active.map((t) => t.scrapeInterval)) ?? DEFAULT_INTERVAL
  const step = Math.max(1, Math.round(parseDuration(interval) ?? 15))
  const end = Math.floor(Date.now() / 1000 / step) * step
  const start = end - (HISTORY_LENGTH - 1) * step
  const grid = Array.from({ length: HISTORY_LENGTH }, (_, i) => start + i * step)

  const [upRange, durRange] = await Promise.allSettled([
    active.length ? client.queryRange("up", { start, end, step }) : Promise.resolve([]),
    active.length ? client.queryRange("scrape_duration_seconds", { start, end, step }) : Promise.resolve([]),
  ])
  const upIdx = indexSeries(upRange.status === "fulfilled" ? upRange.value : [])
  const durIdx = indexSeries(durRange.status === "fulfilled" ? durRange.value : [])

  const managedByKey = indexManaged(managed)
  const matched = new Set<string>()

  const metricsPaths: Record<string, string | null> = {}
  const targets: TargetDTO[] = active.map((t) => {
    const job = t.labels.job ?? t.scrapePool
    const instance = t.labels.instance ?? t.discoveredLabels.__address__ ?? t.scrapeUrl
    const key = targetKey(job, instance)
    const { managedKey, row } = matchManaged(managedByKey, job, instance, t.discoveredLabels.__address__)
    if (row) matched.add(managedKey)
    metricsPaths[job] ??= t.discoveredLabels.__metrics_path__ ?? null
    const lastScrape = t.lastScrape && t.lastScrape !== NEVER && !t.lastScrape.startsWith("0001") ? t.lastScrape : null
    return {
      key,
      job,
      instance,
      scrape_url: t.scrapeUrl,
      labels: userLabels(t.labels),
      health: t.health,
      state: stateOf(t),
      last_error: t.lastError,
      last_scrape: lastScrape ? new Date(lastScrape).toISOString() : null,
      last_scrape_duration: lastScrape ? t.lastScrapeDuration : null,
      scrape_interval: t.scrapeInterval || interval,
      scrape_timeout: t.scrapeTimeout || "10s",
      source: row ? "montic" : "prometheus",
      managed_id: row?.id ?? null,
      ...buildHistory(key, grid, upIdx, durIdx),
      server: serverFor(instance),
    }
  })

  for (const row of managed) {
    const key = targetKey(row.job, row.address)
    if (matched.has(key)) continue
    const url = /^https?:\/\//.test(row.address) ? row.address : `${row.scheme}://${row.address}${row.metrics_path}`
    metricsPaths[row.job] ??= row.metrics_path
    targets.push({
      key,
      job: row.job,
      instance: row.address,
      scrape_url: url,
      labels: stringLabels(row.labels),
      health: "unknown",
      state: "pending",
      last_error: "",
      last_scrape: null,
      last_scrape_duration: null,
      scrape_interval: row.scrape_interval ?? interval,
      scrape_timeout: row.scrape_timeout ?? "10s",
      source: "montic",
      managed_id: row.id,
      history: Array.from({ length: HISTORY_LENGTH }, () => "none"),
      last_success: null,
      consecutive_failures: 0,
      server: serverFor(row.address),
    })
  }

  targets.sort((a, b) => a.job.localeCompare(b.job) || a.instance.localeCompare(b.instance, undefined, { numeric: true }))
  return { ...summarizeTargets(targets, metricsPaths), targets }
}

export function emptyTargets(): Omit<TargetsResponse, "data_source"> {
  return { ...summarizeTargets([]), targets: [] }
}
