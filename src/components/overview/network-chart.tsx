"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import type { Sample } from "@/app/api/overview/types"
import { ChartTooltip, HoverCursor, HoverDot, useChartHover } from "./chart-hover"
import {
  VB,
  areaPath,
  formatBits,
  formatBitsShort,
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

function mirroredScale(max: number) {
  const step = niceCeil(Math.max(max, 1) / 2)
  const top = step * 2
  return {
    domain: [-top, top] as const,
    ticks: [top, step, 0, -step, -top].map((v) => ({ v, label: v === 0 ? "0" : formatBitsShort(Math.abs(v)) })),
  }
}

export function NetworkChart({
  rx,
  tx,
  peak,
  start,
  end,
}: {
  rx: Sample[]
  tx: Sample[]
  peak: Sample | null
  start: number
  end: number
}) {
  const id = safeId(React.useId())
  const range = React.useMemo(() => [start, end] as const, [start, end])
  const base = rx.length >= tx.length ? rx : tx
  const { hover, handlers } = useChartHover(base, range)

  const { domain, ticks } = React.useMemo(
    () => mirroredScale(Math.max(0, ...rx.map((s) => s.value), ...tx.map((s) => s.value))),
    [rx, tx],
  )

  const paths = React.useMemo(() => {
    const rxPts = toPoints(rx, range, domain)
    const txPts = toPoints(tx, range, domain, { invert: true })
    const zero = VB / 2
    return {
      rxLine: monotonePath(rxPts),
      rxArea: areaPath(rxPts, zero),
      txLine: monotonePath(txPts),
      txArea: areaPath(txPts, zero),
    }
  }, [rx, tx, range, domain])

  const xOf = (t: number) => (t - range[0]) / (range[1] - range[0])
  const xTicks = React.useMemo(() => timeTicks(start, end, 5), [start, end])
  const multiDay = end - start > 86400

  const ht = hover ? base[hover.index]?.t : undefined
  const hs = hover && ht !== undefined ? { t: ht, rx: sampleAt(rx, ht), tx: sampleAt(tx, ht), width: hover.width } : null
  const hx = hs ? xOf(hs.t) : 0
  const px = peak ? xOf(peak.t) : 0
  const py = peak ? yFraction(peak.value, domain) : 0

  return (
    <div className="@container absolute top-[41.5px] right-4 bottom-[52px] left-[52px]">
      {ticks.map((tk) => {
        const top = `${yFraction(tk.v, domain) * 100}%`
        return (
          <React.Fragment key={tk.v}>
            <div
              aria-hidden
              className={tk.v === 0 ? "absolute inset-x-0 h-px bg-[#2a2a2a]" : "absolute inset-x-0 h-px bg-[#1e1e1e]"}
              style={{ top }}
            />
            <span
              className="absolute right-[calc(100%+8px)] -translate-y-1/2 font-mono text-[10.5px] leading-none text-ink-4"
              style={{ top }}
            >
              {tk.label}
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
              "absolute top-[calc(100%+17px)] font-mono text-[10.5px] leading-[14px] whitespace-nowrap text-ink-4",
              i % 2 === 1 && "@max-md:hidden",
            )}
            style={{ left: `${x * 100}%`, transform: `translateX(${tickShift(x)})` }}
          >
            {tk.label}
          </span>
        )
      })}

      <span className="absolute top-3 left-[5px] -translate-y-1/2 font-mono text-[11px] leading-none text-green/85">
        ↓ receive
      </span>
      <span className="absolute bottom-3 left-[5px] translate-y-1/2 font-mono text-[11px] leading-none text-violet/85">
        ↑ transmit
      </span>

      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        preserveAspectRatio="none"
        overflow="visible"
        className="absolute inset-0 size-full"
        role="img"
        aria-label="Network receive and transmit rate over the selected range"
      >
        <defs>
          <linearGradient id={`${id}-rx`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--montic-green)" stopOpacity={0.24} />
            <stop offset="1" stopColor="var(--montic-green)" stopOpacity={0.05} />
          </linearGradient>
          <linearGradient id={`${id}-tx`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--montic-violet)" stopOpacity={0.17} />
            <stop offset="1" stopColor="var(--montic-violet)" stopOpacity={0.04} />
          </linearGradient>
        </defs>
        <path d={paths.rxArea} fill={`url(#${id}-rx)`} />
        <path d={paths.txArea} fill={`url(#${id}-tx)`} />
        <path
          d={paths.rxLine}
          fill="none"
          stroke="var(--montic-green)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={paths.txLine}
          fill="none"
          stroke="var(--montic-violet)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {hs ? (
        <>
          <HoverCursor x={hx} />
          {hs.rx ? <HoverDot x={xOf(hs.rx.t)} y={yFraction(hs.rx.value, domain)} className="bg-green" /> : null}
          {hs.tx ? <HoverDot x={xOf(hs.tx.t)} y={yFraction(-hs.tx.value, domain)} className="bg-violet" /> : null}
          <ChartTooltip
            x={hx}
            width={hs.width}
            gutterLeft={46}
            gutterRight={10}
            time={formatTooltipTime(hs.t, !multiDay)}
            rows={[
              { key: "rx", label: "rx", swatch: "bg-green", value: formatBits(hs.rx?.value ?? 0) },
              { key: "tx", label: "tx", swatch: "bg-violet", value: formatBits(hs.tx?.value ?? 0) },
            ]}
          />
        </>
      ) : peak && peak.value > 0 ? (
        <>
          <span
            className="pointer-events-none absolute flex h-[19px] items-center rounded-md border border-[#333] bg-[#1a1a1a] px-2 font-mono text-[11px] whitespace-nowrap text-[#cfcfcf]"
            style={{
              left: `${px * 100}%`,
              top: py < 0.2 ? `calc(${py * 100}% + 12px)` : `calc(${py * 100}% - 37px)`,
              transform: `translateX(${tickShift(px)})`,
            }}
          >
            peak {formatBits(peak.value)}
          </span>
          <HoverDot x={px} y={py} className="size-[10px] bg-green" />
        </>
      ) : null}

      <div className="absolute inset-0 touch-pan-y select-none" {...handlers} />
    </div>
  )
}
