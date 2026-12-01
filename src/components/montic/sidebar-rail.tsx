"use client"

import * as React from "react"

type Span = [number, number]

const DROP = 20
const OFFSET = 10.5
const BEND = 7
const MIN_ROW = 2 * BEND + 2
const LEAD_MS = 380
const TRAIL_MS = 640

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const empty = (s: Span) => s[1] - s[0] < 0.5

function curveLength(x0: number, y0: number, x1: number, y1: number) {
  const mid = (y0 + y1) / 2
  let length = 0
  let px = x0
  let py = y0
  for (let i = 1; i <= 16; i++) {
    const t = i / 16
    const k = 3 * t * t - 2 * t * t * t
    const y = (1 - t) ** 3 * y0 + 3 * (1 - t) * t * mid + t ** 3 * y1
    const x = x0 + (x1 - x0) * k
    length += Math.hypot(x - px, y - py)
    px = x
    py = y
  }
  return length
}

function trace(box: HTMLElement) {
  const origin = box.getBoundingClientRect()
  const rows = [...box.querySelectorAll<HTMLElement>("[data-rail]")].flatMap((el) => {
    const r = el.getBoundingClientRect()
    const clip = el.closest("[data-rail-clip]")?.getBoundingClientRect()
    const bottom = Math.min(r.bottom, clip?.bottom ?? Infinity)
    if (bottom - r.top < MIN_ROW) return []
    const indent = Number(el.dataset.railIndent ?? 0)
    return [{ el, x: r.left - origin.left + OFFSET + indent, top: r.top - origin.top, bottom: bottom - origin.top }]
  })
  const starts = new Map<HTMLElement, number>()
  let d = ""
  let length = 0
  let y = 0
  rows.forEach((row, i) => {
    const prev = rows[i - 1]
    if (!prev) {
      d = `M${row.x} ${row.top}`
      y = row.top
    } else if (Math.abs(prev.x - row.x) > 1) {
      const y0 = prev.bottom - BEND
      const y1 = row.top + BEND
      const mid = (y0 + y1) / 2
      d += `L${prev.x} ${y0}C${prev.x} ${mid} ${row.x} ${mid} ${row.x} ${y1}`
      length += y0 - y + curveLength(prev.x, y0, row.x, y1)
      y = y1
    }
    starts.set(row.el, length + row.top + (row.bottom - row.top - DROP) / 2 - y)
  })
  const last = rows.at(-1)
  if (last) {
    d += `L${last.x} ${last.bottom}`
    length += last.bottom - y
  }
  return { d, length, starts }
}

export function SidebarRail() {
  const svgRef = React.useRef<SVGSVGElement>(null)
  const railRef = React.useRef<SVGPathElement>(null)
  const dropRef = React.useRef<SVGPathElement>(null)
  const span = React.useRef<Span | null>(null)
  const lastKey = React.useRef<string | null>(null)
  const flight = React.useRef<{ from: Span; to: Span; length: number; t0: number; frame: number } | null>(null)

  const paint = ([a, b]: Span, length: number) => {
    const drop = dropRef.current
    if (!drop) return
    drop.style.strokeDasharray = `${b - a} ${length + DROP}`
    drop.style.strokeDashoffset = `${-a}`
    drop.style.opacity = b - a > 0.5 ? "1" : "0"
  }

  const sync = () => {
    const box = svgRef.current?.parentElement
    if (!box || !railRef.current || !dropRef.current) return
    if (box.offsetParent === null) return
    const { d, length, starts } = trace(box)
    railRef.current.setAttribute("d", d)
    dropRef.current.setAttribute("d", d)

    const active = box.querySelector<HTMLElement>("[data-active]")
    const key = active?.dataset.rail ?? null
    const previous = lastKey.current
    lastKey.current = key
    const start = active ? starts.get(active) : undefined
    const current = span.current

    let target: Span
    if (start !== undefined) target = [start, start + DROP]
    else {
      const mid = current ? (current[0] + current[1]) / 2 : 0
      target = [mid, mid]
    }

    if (flight.current && key === previous) {
      flight.current.to = target
      flight.current.length = length
      return
    }

    const still = !current || key === previous || matchMedia("(prefers-reduced-motion: reduce)").matches
    if (still || (empty(current) && empty(target))) {
      if (flight.current) cancelAnimationFrame(flight.current.frame)
      flight.current = null
      span.current = target
      paint(target, length)
      return
    }

    const entry = target[0] + DROP / 2
    const from: Span = empty(current) ? [entry, entry] : current

    if (flight.current) cancelAnimationFrame(flight.current.frame)
    const run = { from, to: target, length, t0: performance.now(), frame: 0 }
    const step = (now: number) => {
      const t = now - run.t0
      const down = run.to[0] + run.to[1] > run.from[0] + run.from[1]
      const lead = easeOut(Math.min(t / LEAD_MS, 1))
      const trail = easeInOut(Math.min(t / TRAIL_MS, 1))
      const [pa, pb] = down ? [trail, lead] : [lead, trail]
      const next: Span = [run.from[0] + (run.to[0] - run.from[0]) * pa, run.from[1] + (run.to[1] - run.from[1]) * pb]
      span.current = next
      paint(next, run.length)
      if (t < TRAIL_MS) run.frame = requestAnimationFrame(step)
      else flight.current = null
    }
    flight.current = run
    run.frame = requestAnimationFrame(step)
  }

  React.useLayoutEffect(sync)
  const onResize = React.useEffectEvent(sync)

  React.useEffect(() => {
    const box = svgRef.current?.parentElement
    if (!box) return
    const observer = new ResizeObserver(() => onResize())
    observer.observe(box)
    let running = 0
    let frame = 0
    const tick = () => {
      onResize()
      frame = running > 0 ? requestAnimationFrame(tick) : 0
    }
    const onRun = (e: TransitionEvent) => {
      if (e.propertyName !== "grid-template-rows") return
      running++
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const onEnd = (e: TransitionEvent) => {
      if (e.propertyName !== "grid-template-rows") return
      running = Math.max(0, running - 1)
      onResize()
    }
    box.addEventListener("transitionrun", onRun)
    box.addEventListener("transitionend", onEnd)
    box.addEventListener("transitioncancel", onEnd)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      box.removeEventListener("transitionrun", onRun)
      box.removeEventListener("transitionend", onEnd)
      box.removeEventListener("transitioncancel", onEnd)
      if (flight.current) cancelAnimationFrame(flight.current.frame)
    }
  }, [])

  return (
    <svg ref={svgRef} aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
      <path ref={railRef} fill="none" className="stroke-line-2" />
      <path ref={dropRef} fill="none" strokeWidth={2} strokeLinecap="round" className="stroke-ink" />
    </svg>
  )
}
