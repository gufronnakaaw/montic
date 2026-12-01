import type { Sample } from "@/app/api/overview/types"

export const VB = 1000

export type Point = readonly [number, number]

export function monotonePath(pts: readonly Point[]): string {
  const n = pts.length
  if (n === 0) return ""
  if (n === 1) return `M${pts[0][0]},${pts[0][1]}`

  const dx: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1][0] - pts[i][0])
    m.push(dx[i] === 0 ? 0 : (pts[i + 1][1] - pts[i][1]) / dx[i])
  }

  const t: number[] = new Array(n)
  t[0] = m[0]
  t[n - 1] = m[n - 2]
  for (let i = 1; i < n - 1; i++) {
    const s0 = m[i - 1]
    const s1 = m[i]
    const h0 = dx[i - 1]
    const h1 = dx[i]
    const p = (s0 * h1 + s1 * h0) / (h0 + h1)
    t[i] = (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0
  }

  const f = (v: number) => Math.round(v * 100) / 100
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const h = dx[i] / 3
    d += `C${f(x0 + h)},${f(y0 + t[i] * h)} ${f(x1 - h)},${f(y1 - t[i + 1] * h)} ${f(x1)},${f(y1)}`
  }
  return d
}

export function toPoints(
  samples: readonly Sample[],
  [t0, t1]: readonly [number, number],
  [lo, hi]: readonly [number, number],
  { invert = false }: { invert?: boolean } = {},
): Point[] {
  return samples.map((s) => {
    const x = ((s.t - t0) / (t1 - t0)) * VB
    const v = invert ? -s.value : s.value
    const y = (1 - (v - lo) / (hi - lo)) * VB
    return [x, y] as const
  })
}

export function areaPath(pts: readonly Point[], baselineY: number): string {
  if (pts.length === 0) return ""
  const first = pts[0]
  const last = pts[pts.length - 1]
  return `${monotonePath(pts)}L${last[0]},${baselineY}L${first[0]},${baselineY}Z`
}

export function yFraction(v: number, [lo, hi]: readonly [number, number]) {
  return 1 - (v - lo) / (hi - lo)
}

export function nearestIndex(samples: readonly Sample[], t: number) {
  let best = 0
  let bestD = Infinity
  for (let i = 0; i < samples.length; i++) {
    const d = Math.abs(samples[i].t - t)
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const pad = (n: number) => String(n).padStart(2, "0")


export function formatHM(t: number) {
  const d = new Date(t * 1000)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatMD(t: number) {
  const d = new Date(t * 1000)
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`
}

export function formatTooltipTime(t: number, withSeconds = true) {
  const d = new Date(t * 1000)
  return `${formatMD(t)} · ${formatHM(t)}${withSeconds ? `:${pad(d.getSeconds())}` : ""}`
}

const TICK_STEPS = [60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 604800]

export type TimeTick = { t: number; label: string }

export function timeTicks(start: number, end: number, maxTicks: number): TimeTick[] {
  if (!(end > start)) return []
  const off = -new Date(start * 1000).getTimezoneOffset() * 60
  const ticksFor = (step: number) => {
    const out: number[] = []
    for (let k = Math.ceil((start + off) / step); k * step - off <= end; k++) out.push(k * step - off)
    return out
  }
  for (const step of TICK_STEPS) {
    const ticks = ticksFor(step)
    if (ticks.length <= maxTicks) {
      return ticks.map((t) => ({ t, label: step >= 86400 ? formatMD(t) : formatHM(t) }))
    }
  }
  return []
}

export function tickShift(x: number) {
  return x < 0.04 ? "0" : x > 0.96 ? "-100%" : "-50%"
}

export function formatStep(seconds: number) {
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return s ? `${m}m${s}s` : `${m}m`
  }
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return m ? `${h}h${m}m` : `${h}h`
}


export function formatNumber(v: number) {
  const a = Math.abs(v)
  return v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2)
}

const BIT_UNITS = [
  [1e9, "Gb/s", "G"],
  [1e6, "Mb/s", "M"],
  [1e3, "kb/s", "k"],
] as const

export function bitsParts(bps: number, unitOf = bps) {
  const [div, unit] = BIT_UNITS.find(([d]) => Math.abs(unitOf) >= d) ?? [1, "b/s"]
  return { value: formatNumber(bps / div), unit, div }
}

export function formatBits(bps: number) {
  const { value, unit } = bitsParts(bps)
  return `${value} ${unit}`
}

export function formatBitsShort(bps: number) {
  const [div, , short] = BIT_UNITS.find(([d]) => Math.abs(bps) >= d) ?? [1, "", ""]
  const v = bps / div
  return `${Number.isInteger(v) ? v : v.toFixed(1)}${short}`
}

export function formatBytes(bytes: number, digits = 1) {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"]
  let v = Math.abs(bytes)
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${bytes < 0 ? "-" : ""}${v.toFixed(i === 0 ? 0 : digits)} ${units[i]}`
}

export function niceCeil(v: number) {
  if (!(v > 0)) return 1
  const exp = 10 ** Math.floor(Math.log10(v))
  const f = v / exp
  const nice = [1, 2, 2.5, 5, 10].find((n) => f <= n + 1e-9) ?? 10
  return nice * exp
}

export function sampleAt(samples: readonly Sample[], t: number): Sample | undefined {
  if (samples.length === 0) return undefined
  const s = samples[nearestIndex(samples, t)]
  return s
}

export function safeId(id: string) {
  return id.replace(/[^a-zA-Z0-9_-]/g, "")
}
