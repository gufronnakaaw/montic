"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import type { Sample } from "@/app/api/overview/types"
import { ChartTooltip, HoverCursor, useChartHover } from "@/components/overview/chart-hover"
import {
  VB,
  areaPath,
  formatTooltipTime,
  monotonePath,
  safeId,
  sampleAt,
  tickShift,
  timeTicks,
  toPoints,
  yFraction,
} from "@/components/overview/chart-utils"
import { formatValue, niceScale } from "./format"

export type ChartSeries = { key: string; label: string; color: string; samples: Sample[] }

const TOOLTIP_ROWS = 10

export function SeriesChart({
  series,
  start,
  end,
  stacked = false,
  fill = true,
}: {
  series: ChartSeries[]
  start: number
  end: number
  stacked?: boolean
  fill?: boolean
}) {
  const id = safeId(React.useId())
  const range = React.useMemo(() => [start, end] as const, [start, end])

  const plotted = React.useMemo(() => {
    if (!stacked) return series
    const acc = new Map<number, number>()
    return series.map((s) => ({
      ...s,
      samples: s.samples.map((p) => {
        const value = (acc.get(p.t) ?? 0) + p.value
        acc.set(p.t, value)
        return { t: p.t, value }
      }),
    }))
  }, [series, stacked])

  const base = React.useMemo(
    () => plotted.reduce<Sample[]>((a, s) => (s.samples.length > a.length ? s.samples : a), []),
    [plotted],
  )
  const { hover, handlers } = useChartHover(base, range)

  const { domain, ticks } = React.useMemo(() => {
    let lo = Infinity
    let hi = -Infinity
    for (const s of plotted)
      for (const p of s.samples) {
        if (p.value < lo) lo = p.value
        if (p.value > hi) hi = p.value
      }
    return niceScale(lo, hi)
  }, [plotted])

  const drawn = React.useMemo(() => {
    const single = plotted.length === 1
    return plotted.map((s) => {
      const pts = toPoints(s.samples, range, domain)
      const baseline = yFraction(Math.max(domain[0], Math.min(0, domain[1])), domain) * VB
      return { ...s, line: monotonePath(pts), area: fill && (single || stacked) ? areaPath(pts, baseline) : null }
    })
  }, [plotted, range, domain, fill, stacked])

  const xTicks = React.useMemo(() => timeTicks(start, end, 8), [start, end])
  const multiDay = end - start > 86400
  const xOf = (t: number) => (t - range[0]) / (range[1] - range[0])
  const ht = hover ? base[hover.index]?.t : undefined
  const hx = ht !== undefined ? xOf(ht) : 0

  const rows = React.useMemo(() => {
    if (ht === undefined) return []
    const values = series.map((s) => ({ s, v: sampleAt(s.samples, ht)?.value }))
    const sorted = values.filter((x) => x.v !== undefined).sort((a, b) => (b.v ?? 0) - (a.v ?? 0))
    const shown = sorted.slice(0, TOOLTIP_ROWS).map(({ s, v }) => ({
      key: s.key,
      label: s.label,
      swatch: "",
      color: s.color,
      value: formatValue(v),
    }))
    if (sorted.length > TOOLTIP_ROWS) {
      shown.push({ key: "more", label: `+${sorted.length - TOOLTIP_ROWS} more`, swatch: "bg-transparent", color: "transparent", value: "" })
    }
    return shown
  }, [ht, series])

  return (
    <div className="@container absolute top-4 right-4 bottom-[38px] left-[58px]">
      {ticks.map((v) => {
        const top = `${yFraction(v, domain) * 100}%`
        return (
          <React.Fragment key={v}>
            <div aria-hidden className="absolute inset-x-0 h-px bg-[#1e1e1e]" style={{ top }} />
            <span
              className="absolute right-[calc(100%+8px)] -translate-y-1/2 font-mono text-[10.5px] leading-none whitespace-nowrap text-ink-4"
              style={{ top }}
            >
              {formatValue(v)}
            </span>
          </React.Fragment>
        )
      })}

      {xTicks.map((tk, i) => {
        const x = xOf(tk.t)
        return (
          <span
            key={tk.t}
            className={cn(
              "absolute top-[calc(100%+11px)] font-mono text-[10.5px] leading-[14px] whitespace-nowrap text-ink-4",
              i % 2 === 1 && "@max-lg:hidden",
            )}
            style={{ left: `${x * 100}%`, transform: `translateX(${tickShift(x)})` }}
          >
            {tk.label}
          </span>
        )
      })}

      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        preserveAspectRatio="none"
        overflow="visible"
        className="absolute inset-0 size-full"
        role="img"
        aria-label="Query result over time"
      >
        <defs>
          {drawn.map((d) =>
            d.area ? (
              <linearGradient key={d.key} id={`${id}-${safeId(d.key)}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={d.color} stopOpacity={stacked ? 0.22 : 0.2} />
                <stop offset="1" stopColor={d.color} stopOpacity={stacked ? 0.08 : 0.03} />
              </linearGradient>
            ) : null,
          )}
        </defs>
        {[...drawn].reverse().map((d) =>
          d.area ? <path key={`a-${d.key}`} d={d.area} fill={`url(#${id}-${safeId(d.key)})`} /> : null,
        )}
        {drawn.map((d) => (
          <path
            key={`l-${d.key}`}
            d={d.line}
            fill="none"
            stroke={d.color}
            strokeWidth={1.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      {hover && ht !== undefined ? (
        <>
          <HoverCursor x={hx} />
          {drawn.map((d) => {
            const s = sampleAt(d.samples, ht)
            return s ? (
              <span
                key={d.key}
                aria-hidden
                className="pointer-events-none absolute size-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface"
                style={{ left: `${xOf(s.t) * 100}%`, top: `${yFraction(s.value, domain) * 100}%`, backgroundColor: d.color }}
              />
            ) : null
          })}
          <ChartTooltip
            x={hx}
            width={hover.width}
            gutterLeft={52}
            gutterRight={10}
            time={formatTooltipTime(ht, !multiDay)}
            rows={rows}
          />
        </>
      ) : null}

      <div className="absolute inset-0 touch-pan-y select-none" {...handlers} />
    </div>
  )
}
