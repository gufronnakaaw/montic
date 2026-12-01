"use client"

import * as React from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { LegendSwatch, Panel, PanelHeader } from "@/components/montic/panel"
import type { TimeRange } from "@/lib/search-params"
import type { OverviewMemory, Sample } from "@/app/api/overview/types"
import { ChartTooltip, HoverCursor, HoverDot, useChartHover } from "./chart-hover"
import { VB, areaPath, formatBytes, formatTooltipTime, monotonePath, safeId, toPoints, yFraction } from "./chart-utils"
import { PanelMenu } from "./panel-menu"

type SegmentKey = "used" | "cached" | "buffers" | "free"

const SEGMENT: Record<SegmentKey, { color: string; hint: string }> = {
  used: { color: "bg-blue", hint: "Held by processes" },
  cached: { color: "bg-blue/40", hint: "Page cache, reclaimable" },
  buffers: { color: "bg-violet", hint: "Kernel buffers, reclaimable" },
  free: { color: "bg-[#333]", hint: "Not in use" },
}

const dash = "—"

function pressure(pct: number | null) {
  if (pct === null) return { dot: "bg-blue", pill: "bg-surface-3 text-ink-2", stroke: "var(--montic-blue)" }
  if (pct >= 90) return { dot: "bg-red", pill: "bg-red/12 text-red", stroke: "var(--montic-red)" }
  if (pct >= 75) return { dot: "bg-yellow", pill: "bg-yellow/12 text-yellow", stroke: "var(--montic-yellow)" }
  return { dot: "bg-blue", pill: "bg-blue/12 text-blue", stroke: "var(--montic-blue)" }
}

function pctOf(part: number | null, total: number | null) {
  return part !== null && total ? (part / total) * 100 : null
}

export function MemoryBreakdownPanel({
  memory,
  range,
  start,
  end,
}: {
  memory: OverviewMemory & { query: string }
  range: TimeRange
  start: number
  end: number
}) {
  const [active, setActive] = React.useState<SegmentKey | null>(null)

  const segments = (
    [
      { key: "used", bytes: memory.used_bytes },
      { key: "cached", bytes: memory.cached_bytes },
      { key: "buffers", bytes: memory.buffers_bytes },
      { key: "free", bytes: memory.free_bytes },
    ] satisfies { key: SegmentKey; bytes: number | null }[]
  ).map((s) => ({ ...s, pct: pctOf(s.bytes, memory.total_bytes) }))
  const sum = segments.reduce((a, s) => a + (s.bytes ?? 0), 0) || 1

  const usedPct = pctOf(memory.used_bytes, memory.total_bytes)
  const tone = pressure(usedPct)
  const first = memory.usage[0]?.value
  const last = memory.usage[memory.usage.length - 1]?.value
  const delta = first !== undefined && last !== undefined ? last - first : null
  const peak = memory.usage.length ? Math.max(...memory.usage.map((s) => s.value)) : null

  return (
    <Panel className="flex h-[298px] flex-col">
      <PanelHeader
        title="Memory breakdown"
        actions={
          <div className="-my-1 -mr-1.5">
            <PanelMenu query={memory.query} />
          </div>
        }
      />

      <div className="mt-0.5 flex items-center gap-3 px-4">
        <div className="flex min-w-0 items-baseline gap-2.5 leading-8">
          <span className="text-2xl font-medium tracking-[-0.01em] text-ink tabular-nums">
            {memory.used_bytes !== null ? formatBytes(memory.used_bytes) : dash}
          </span>
          <span className="truncate text-sm text-ink-3">
            of {memory.total_bytes !== null ? formatBytes(memory.total_bytes, 0) : dash}
          </span>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {delta !== null && Math.abs(delta) >= 0.05 ? (
            <span
              className="inline-flex items-center gap-0.5 font-mono text-[11.5px] text-ink-3"
              title={`Change over the last ${range}`}
            >
              {delta > 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
              {Math.abs(delta).toFixed(1)}%
            </span>
          ) : null}
          <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-[12px] font-medium tabular-nums", tone.pill)}>
            {usedPct !== null ? `${usedPct.toFixed(1)}%` : dash}
          </span>
        </div>
      </div>

      <div
        className="mx-4 mt-2.5 flex h-2.5 gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label={segments.map((s) => `${s.key} ${s.bytes !== null ? formatBytes(s.bytes) : dash}`).join(", ")}
        onPointerLeave={() => setActive(null)}
      >
        {segments.map((s) => (
          <span
            key={s.key}
            onPointerEnter={() => setActive(s.key)}
            className={cn(
              "h-full rounded-[2px] transition-[width,opacity] duration-700 ease-out motion-reduce:transition-none",
              SEGMENT[s.key].color,
              active && active !== s.key && "opacity-30",
            )}
            style={{ width: `${((s.bytes ?? 0) / sum) * 100}%` }}
          />
        ))}
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-x-5 px-4" onPointerLeave={() => setActive(null)}>
        {segments.map((s) => (
          <div
            key={s.key}
            title={SEGMENT[s.key].hint}
            onPointerEnter={() => setActive(s.key)}
            className={cn(
              "-mx-1.5 flex h-6 items-center gap-2 rounded-md px-1.5 transition-[background-color,opacity] duration-150",
              active === s.key && "bg-surface-2",
              active && active !== s.key && "opacity-45",
            )}
          >
            <LegendSwatch className={SEGMENT[s.key].color} />
            <dt className="text-[13px] text-ink-2">{s.key}</dt>
            <dd className="ml-auto flex items-baseline gap-1.5 font-mono tabular-nums">
              <span className="text-[12.5px] text-ink">{s.bytes !== null ? formatBytes(s.bytes) : dash}</span>
              <span className="w-9 text-right text-[11px] text-ink-4">
                {s.pct !== null ? `${Math.round(s.pct)}%` : ""}
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mx-4 mt-2 border-t border-line" />

      <div className="mt-2.5 flex items-center justify-between gap-3 px-4 font-mono text-[11px] leading-4 text-ink-4">
        <span className="truncate">
          used % · {range}
          {peak !== null ? <span className="text-ink-3"> · peak {peak.toFixed(1)}%</span> : null}
        </span>
        <span className="shrink-0">
          swap{" "}
          {memory.swap_total_bytes
            ? `${formatBytes(memory.swap_used_bytes ?? 0)} / ${formatBytes(memory.swap_total_bytes, 0)}`
            : "off"}
        </span>
      </div>

      <div className="relative mx-4 mt-2 mb-4 min-h-0 flex-1">
        <MemoryUsageChart
          samples={memory.usage}
          start={start}
          end={end}
          total={memory.total_bytes}
          stroke={tone.stroke}
          dot={tone.dot}
        />
      </div>
    </Panel>
  )
}

function usageDomain(samples: readonly Sample[]): readonly [number, number] {
  if (samples.length === 0) return [0, 100]
  const values = samples.map((s) => s.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = Math.max((max - min) * 0.35, 1)
  return [Math.max(0, min - pad), Math.min(100, max + pad)]
}

function MemoryUsageChart({
  samples,
  start,
  end,
  total,
  stroke,
  dot,
}: {
  samples: Sample[]
  start: number
  end: number
  total: number | null
  stroke: string
  dot: string
}) {
  const id = safeId(React.useId())
  const range = React.useMemo(() => [start, end] as const, [start, end])
  const domain = React.useMemo(() => usageDomain(samples), [samples])
  const { hover, handlers } = useChartHover(samples, range)

  const paths = React.useMemo(() => {
    const pts = toPoints(samples, range, domain)
    return { line: monotonePath(pts), area: areaPath(pts, VB) }
  }, [samples, range, domain])

  if (samples.length < 2) {
    return (
      <div className="grid h-full place-items-center border-b border-line-2 font-mono text-[11px] text-ink-4">
        no samples in range
      </div>
    )
  }

  const xOf = (t: number) => (t - range[0]) / (range[1] - range[0])
  const lastSample = samples[samples.length - 1]
  const hs = hover ? samples[hover.index] : null
  const multiDay = end - start > 86400

  return (
    <div className="absolute inset-0 border-b border-line-2">
      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        preserveAspectRatio="none"
        overflow="visible"
        className="absolute inset-0 size-full"
        role="img"
        aria-label="Memory used percent over the selected range"
      >
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={stroke} stopOpacity={0.26} />
            <stop offset="1" stopColor={stroke} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <path d={paths.area} fill={`url(#${id}-fill)`} className="transition-[d] duration-700 ease-out" />
        <path
          d={paths.line}
          fill="none"
          stroke={stroke}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          className="transition-[d] duration-700 ease-out"
        />
      </svg>

      {hs ? (
        <>
          <HoverCursor x={xOf(hs.t)} />
          <HoverDot x={xOf(hs.t)} y={yFraction(hs.value, domain)} className={dot} />
          <ChartTooltip
            x={xOf(hs.t)}
            width={hover?.width ?? 0}
            top={-6}
            time={formatTooltipTime(hs.t, !multiDay)}
            rows={[
              { key: "pct", label: "used", swatch: dot, value: `${hs.value.toFixed(1)}%` },
              ...(total
                ? [{ key: "bytes", label: "bytes", swatch: "bg-blue/40", value: formatBytes((hs.value / 100) * total) }]
                : []),
            ]}
          />
        </>
      ) : (
        <span
          aria-hidden
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${xOf(lastSample.t) * 100}%`, top: `${yFraction(lastSample.value, domain) * 100}%` }}
        >
          <span
            className="absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping"
            style={{ backgroundColor: stroke }}
          />
          <span className="relative block size-[7px] rounded-full" style={{ backgroundColor: stroke }} />
        </span>
      )}

      <div className="absolute inset-0 touch-pan-y select-none" {...handlers} />
    </div>
  )
}
