import type { RefreshInterval, TimeRange } from "@/lib/search-params"

export const RANGE_SECONDS: Record<TimeRange, number> = {
  "5m": 5 * 60,
  "15m": 15 * 60,
  "1h": 60 * 60,
  "6h": 6 * 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
}

export const REFRESH_MS: Record<RefreshInterval, number | false> = {
  off: false,
  "5s": 5_000,
  "15s": 15_000,
  "30s": 30_000,
  "1m": 60_000,
  "5m": 300_000,
}

export function stepForRange(rangeSeconds: number, points = 120): number {
  return Math.max(15, Math.ceil(rangeSeconds / points))
}

export function rangeWindow(range: TimeRange, now = Date.now() / 1000) {
  const seconds = RANGE_SECONDS[range] ?? RANGE_SECONDS["1h"]
  const end = Math.floor(now)
  return { start: end - seconds, end, step: stepForRange(seconds), seconds }
}

export function isTimeRange(value: string | null | undefined): value is TimeRange {
  return !!value && value in RANGE_SECONDS
}
