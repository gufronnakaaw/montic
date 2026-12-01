"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import type { CpuModeSeries } from "@/app/api/overview/types"
import { ChartTooltip, HoverCursor, HoverDot, useChartHover } from "./chart-hover"
import {
  VB,
  areaPath,
  formatTooltipTime,
  monotonePath,
  niceCeil,
  safeId,
  sampleAt,
  tickShift,
  timeTicks,
  toPoints,
  yFraction,
} from "./chart-utils"

type ModeStyle = {
  label: string
  color: string
  swatch: string
  area?: readonly [number, number]
}

const CPU_MODES: Record<string, ModeStyle> = {
  user: { label: "user", color: "var(--montic-pink)", swatch: "bg-pink", area: [0.2, 0.05] },
  system: { label: "system", color: "var(--montic-blue)", swatch: "bg-blue", area: [0.16, 0.03] },
  iowait: { label: "iowait", color: "var(--montic-yellow)", swatch: "bg-yellow" },
}

function percentScale(max: number) {
  const step = max > 75 ? 25 : Math.max(1, niceCeil(max / 4))
  const top = step * 4
  return { domain: [0, top] as const, ticks: [4, 3, 2, 1, 0].map((i) => i * step) }
}

export function CpuModeChart({
  series,
  start,
  end,
}: {
  series: CpuModeSeries[]
  start: number
  end: number
}) {
  const id = safeId(React.useId())
  const base = React.useMemo(
    () => series.reduce((a, s) => (s.samples.length > a.length ? s.samples : a), series[0]?.samples ?? []),
    [series],
  )
  const range = React.useMemo(() => [start, end] as const, [start, end])
  const { hover, handlers } = useChartHover(base, range)

  const { domain, ticks } = React.useMemo(
    () => percentScale(Math.max(0, ...series.flatMap((s) => s.samples.map((p) => p.value)))),
    [series],
  )

  const drawn = React.useMemo(
    () =>
      series.map((s) => {
        const mode = s.mode
        const style = CPU_MODES[mode] ?? { label: mode, color: "var(--montic-ink-2)", swatch: "bg-ink-2" }
        const pts = toPoints(s.samples, range, domain)
        return { mode, style, samples: s.samples, line: monotonePath(pts), area: style.area ? areaPath(pts, VB) : null }
      }),
    [series, range, domain],
  )

  const xTicks = React.useMemo(() => timeTicks(start, end, 7), [start, end])
  const multiDay = end - start > 86400
  const xOf = (t: number) => (t - range[0]) / (range[1] - range[0])

  const ht = hover ? base[hover.index]?.t : undefined
  const hx = ht !== undefined ? xOf(ht) : 0

  return (
    <div className="@container absolute top-[25.5px] right-3 bottom-[41px] left-[50px]">
      {ticks.map((v) => {
        const top = `${yFraction(v, domain) * 100}%`
        return (
          <React.Fragment key={v}>
            <div aria-hidden className="absolute inset-x-0 h-px bg-[#1e1e1e]" style={{ top }} />
            <span
              className="absolute right-[calc(100%+7px)] -translate-y-1/2 font-mono text-[10.5px] leading-none text-ink-4"
              style={{ top }}
            >
              {v}%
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
        aria-label="CPU usage by mode over the selected range"
        role="img"
      >
        <defs>
          {drawn.map((d) =>
            d.style.area ? (
              <linearGradient key={d.mode} id={`${id}-${d.mode}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={d.style.color} stopOpacity={d.style.area[0]} />
                <stop offset="1" stopColor={d.style.color} stopOpacity={d.style.area[1]} />
              </linearGradient>
            ) : null,
          )}
        </defs>
        {drawn.map((d) =>
          d.area ? <path key={`a-${d.mode}`} d={d.area} fill={`url(#${id}-${d.mode})`} /> : null,
        )}
        {drawn.map((d) => (
          <path
            key={`l-${d.mode}`}
            d={d.line}
            fill="none"
            stroke={d.style.color}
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
              <HoverDot key={d.mode} x={xOf(s.t)} y={yFraction(s.value, domain)} className={d.style.swatch} />
            ) : null
          })}
          <ChartTooltip
            x={hx}
            width={hover.width}
            gutterLeft={44}
            gutterRight={6}
            time={formatTooltipTime(ht, !multiDay)}
            rows={drawn.map((d) => ({
              key: d.mode,
              label: d.style.label,
              swatch: d.style.swatch,
              value: `${(sampleAt(d.samples, ht)?.value ?? 0).toFixed(1)}%`,
            }))}
          />
        </>
      ) : null}

      <div className="absolute inset-0 touch-pan-y select-none" {...handlers} />
    </div>
  )
}
