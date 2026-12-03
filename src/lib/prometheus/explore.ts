import {
  EXPLORE_MAX_SERIES,
  LABEL_VALUES_LIMIT,
  type ExploreInstantSeries,
  type MetricLabelsResponse,
  type ExploreMode,
  type ExploreRangeSeries,
  type MetricInfo,
  type MetricType,
} from "@/lib/explore"
import type { TimeRange } from "@/lib/search-params"
import { rangeWindow, stepForRange } from "@/lib/time-range"
import { sampleValue, type PromClient } from "./client"

const POINTS = 240
const METRIC_TYPES: MetricType[] = ["counter", "gauge", "histogram", "summary"]

export type ExploreParams = { query: string; mode: ExploreMode; range: TimeRange }

export async function runRange(client: PromClient, { query, range }: ExploreParams) {
  const { start, end, seconds } = rangeWindow(range)
  const step = stepForRange(seconds, POINTS)
  const result = await client.queryRange(query, { start, end, step })
  const series: ExploreRangeSeries[] = result.slice(0, EXPLORE_MAX_SERIES).map((r) => ({
    labels: r.metric,
    samples: r.values.flatMap(([t, v]) => {
      const value = Number(v)
      return Number.isFinite(value) ? [{ t, value }] : []
    }),
  }))
  return { start, end, step, series, total_series: result.length }
}

export async function runInstant(client: PromClient, { query }: ExploreParams) {
  const time = Math.floor(Date.now() / 1000)
  const result = await client.query(query, time)
  const series: ExploreInstantSeries[] = result
    .map((r) => ({ labels: r.metric, value: sampleValue(r.value), raw: r.value[1] }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity))
    .slice(0, EXPLORE_MAX_SERIES)
  return { time, series, total_series: result.length }
}

export async function listMetrics(client: PromClient): Promise<MetricInfo[]> {
  const [names, meta] = await Promise.all([client.labelValues("__name__"), client.metadata().catch(() => ({}))])
  const lookup = meta as Record<string, { type: string; help: string }[]>
  return names.map((name) => {
    const base = name.replace(/_(bucket|sum|count)$/, "")
    const m = lookup[name]?.[0] ?? (base !== name ? lookup[base]?.[0] : undefined)
    const type = METRIC_TYPES.find((t) => t === m?.type) ?? "unknown"
    return { name, type, help: m?.help ?? "" }
  })
}

const SERIES_LIMIT = 5000

export function groupLabels(metric: string, series: Record<string, string>[]): MetricLabelsResponse {
  const values = new Map<string, Set<string>>()
  for (const s of series) {
    for (const [k, v] of Object.entries(s)) {
      if (k === "__name__") continue
      let set = values.get(k)
      if (!set) values.set(k, (set = new Set()))
      set.add(v)
    }
  }
  const labels = [...values.entries()]
    .map(([name, set]) => {
      const all = [...set].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
      return { name, values: all.slice(0, LABEL_VALUES_LIMIT), total: all.length }
    })
    .sort((a, b) => a.total - b.total || a.name.localeCompare(b.name))
  return { metric, series: series.length, truncated: series.length >= SERIES_LIMIT, labels }
}

export async function metricLabels(client: PromClient, metric: string): Promise<MetricLabelsResponse> {
  const end = Math.floor(Date.now() / 1000)
  const series = await client.series(metric, { start: end - 3600, end, limit: SERIES_LIMIT })
  return groupLabels(metric, series.slice(0, SERIES_LIMIT))
}
