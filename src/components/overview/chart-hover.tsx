"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import type { Sample } from "@/app/api/overview/types"
import { nearestIndex } from "./chart-utils"

export type HoverState = {
  index: number
  width: number
}

export function useChartHover(samples: readonly Sample[], range: readonly [number, number]) {
  const [hover, setHover] = React.useState<HoverState | null>(null)
  const ref = React.useRef<HTMLDivElement>(null)
  const active = hover !== null

  const track = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width === 0) return
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const t = range[0] + frac * (range[1] - range[0])
    const index = nearestIndex(samples, t)
    setHover((prev) =>
      prev && prev.index === index && prev.width === rect.width ? prev : { index, width: rect.width },
    )
  }
  const onPointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") setHover(null)
  }

  React.useEffect(() => {
    if (!active) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) setHover(null)
    }
    document.addEventListener("pointerdown", onDown)
    return () => document.removeEventListener("pointerdown", onDown)
  }, [active])

  return {
    hover,
    handlers: { ref, onPointerDown: track, onPointerMove: track, onPointerLeave },
  }
}

export function HoverCursor({ x }: { x: number }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-[#4a4a4a]"
      style={{ left: `${x * 100}%` }}
    />
  )
}

export function HoverDot({ x, y, className }: { x: number; y: number; className: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface",
        className,
      )}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
    />
  )
}

export type TooltipRow = { key: string; label: string; swatch: string; value: string; color?: string }

const TOOLTIP_W = 156
const TOOLTIP_FIT = 176
const TOOLTIP_GAP = 14

export function ChartTooltip({
  x,
  width,
  time,
  rows,
  top = 8,
  gutterLeft = 0,
  gutterRight = 0,
}: {
  x: number
  width: number
  time: string
  rows: TooltipRow[]
  top?: number
  gutterLeft?: number
  gutterRight?: number
}) {
  const px = x * width
  const transform =
    px + TOOLTIP_GAP + TOOLTIP_FIT <= width + gutterRight
      ? `translateX(${TOOLTIP_GAP}px)`
      : px - TOOLTIP_GAP - TOOLTIP_FIT >= -gutterLeft
        ? `translateX(calc(-100% - ${TOOLTIP_GAP}px))`
        : `translateX(${-x * 100}%)`
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 rounded-lg border border-[#2c2c2c] bg-[#181818]/95 px-3 pt-[7px] pb-1 shadow-[0_10px_28px_rgba(0,0,0,0.5)] backdrop-blur-sm"
      style={{
        left: `${x * 100}%`,
        top,
        minWidth: TOOLTIP_W,
        transform,
      }}
    >
      <div className="mb-1.5 font-mono text-[11px] leading-4 whitespace-nowrap text-ink-3">{time}</div>
      {rows.map((r) => (
        <div key={r.key} className="flex h-5 items-center gap-2 text-[13px] whitespace-nowrap">
          <span
            className={cn("size-2 shrink-0 rounded-[2px]", r.swatch)}
            style={r.color ? { backgroundColor: r.color } : undefined}
          />
          <span className="max-w-80 truncate text-[#c9c9c9]">{r.label}</span>
          <span className="ml-auto pl-5 font-mono text-[12.5px] text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  )
}
