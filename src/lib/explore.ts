import type { Sample } from "@/app/api/overview/types"

export const exploreModes = ["range", "instant"] as const
export type ExploreMode = (typeof exploreModes)[number]

export const EXPLORE_MAX_SERIES = 100
export const EXPLORE_MAX_QUERY = 4000

export type MetricType = "counter" | "gauge" | "histogram" | "summary" | "unknown"

export type ExploreLabels = Record<string, string>

export type ExploreRangeSeries = { labels: ExploreLabels; samples: Sample[] }
export type ExploreInstantSeries = { labels: ExploreLabels; value: number | null; raw: string }

type ExploreBase = {
  data_source: { id: string; name: string }
  total_series: number
  truncated: boolean
  took_ms: number
}

export type ExploreResponse =
  | (ExploreBase & { mode: "range"; start: number; end: number; step: number; series: ExploreRangeSeries[] })
  | (ExploreBase & { mode: "instant"; time: number; series: ExploreInstantSeries[] })

export type MetricInfo = { name: string; type: MetricType; help: string }
export type MetricsResponse = { metrics: MetricInfo[] }

export const LABEL_VALUES_LIMIT = 50

export type MetricLabel = { name: string; values: string[]; total: number }
export type MetricLabelsResponse = { metric: string; series: number; truncated: boolean; labels: MetricLabel[] }

export function seriesName(labels: ExploreLabels) {
  const { __name__: name, ...rest } = labels
  const pairs = Object.entries(rest)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}="${v}"`)
  if (!pairs.length) return name ?? "{}"
  return `${name ?? ""}{${pairs.join(", ")}}`
}
