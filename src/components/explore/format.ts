import type { ExploreLabels } from "@/lib/explore"

export const PALETTE = [
  "#f472b6",
  "#5b9cf6",
  "#a78bfa",
  "#3fb950",
  "#e3b341",
  "#2dd4bf",
  "#fb923c",
  "#f2555a",
  "#38bdf8",
  "#a3e635",
  "#e879f9",
  "#a1a1a1",
]

export const colorAt = (i: number) => PALETTE[i % PALETTE.length]

const SI = [
  [1e12, "T"],
  [1e9, "G"],
  [1e6, "M"],
  [1e3, "k"],
] as const

export function formatValue(v: number | null | undefined) {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—"
  const a = Math.abs(v)
  for (const [div, suffix] of SI) {
    if (a >= div * 10) return `${trim((v / div).toFixed(2))}${suffix}`
  }
  if (a === 0) return "0"
  if (a >= 100) return trim(v.toFixed(1))
  if (a >= 1) return trim(v.toFixed(2))
  if (a >= 0.01) return trim(v.toFixed(3))
  return v.toPrecision(3)
}

function trim(s: string) {
  return s.includes(".") ? s.replace(/\.?0+$/, "") : s
}

function niceStep(span: number, count: number) {
  const raw = span / count
  const exp = 10 ** Math.floor(Math.log10(raw))
  const f = raw / exp
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return nice * exp
}

export function niceScale(min: number, max: number, count = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { domain: [0, 1] as const, ticks: [0, 0.25, 0.5, 0.75, 1] }
  let lo = min >= 0 ? 0 : min
  let hi = max <= 0 ? 0 : max
  if (lo === hi) {
    hi = lo === 0 ? 1 : hi + Math.abs(hi) * 0.5
    if (min < 0 && max < 0) lo = min - Math.abs(min) * 0.5
  }
  const step = niceStep(hi - lo, count)
  const top = Math.ceil(hi / step - 1e-9) * step
  const bottom = Math.floor(lo / step + 1e-9) * step
  const ticks: number[] = []
  for (let v = top; v >= bottom - step / 2; v -= step) ticks.push(Math.abs(v) < step / 1e6 ? 0 : v)
  return { domain: [bottom, top] as const, ticks }
}

export function legendName(labels: ExploreLabels, varying: string[] | null) {
  const { __name__: name, ...rest } = labels
  if (varying?.length === 1 && varying[0] in rest) return rest[varying[0]]
  const keys = varying ?? Object.keys(rest)
  const pairs = keys.filter((k) => k in rest).map((k) => `${k}="${rest[k]}"`)
  if (!pairs.length) return name ?? "{}"
  return `{${pairs.join(", ")}}`
}

export function varyingLabels(all: ExploreLabels[]) {
  if (all.length < 2) return null
  const keys = new Set(all.flatMap((l) => Object.keys(l).filter((k) => k !== "__name__")))
  const out = [...keys].filter((k) => new Set(all.map((l) => l[k] ?? "")).size > 1).sort()
  return out.length ? out : null
}
