"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { CornerDownLeft, Loader2, Search, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { apiFetch, qs } from "@/lib/api-client"
import type { MetricInfo, MetricLabelsResponse, MetricType } from "@/lib/explore"

const TYPES: (MetricType | "all")[] = ["all", "counter", "gauge", "histogram", "summary"]
const LIST_LIMIT = 300

const TYPE_DOT: Record<MetricType, string> = {
  counter: "bg-blue",
  gauge: "bg-green",
  histogram: "bg-violet",
  summary: "bg-yellow",
  unknown: "bg-ink-4",
}

const TYPE_CHIP: Record<MetricType, string> = {
  counter: "border-blue/35 bg-blue/10 text-blue",
  gauge: "border-green/35 bg-green/10 text-green-2",
  histogram: "border-violet/35 bg-violet/10 text-violet",
  summary: "border-yellow/35 bg-yellow/10 text-yellow",
  unknown: "border-line-2 bg-surface-3 text-ink-3",
}

type Picked = Record<string, string[]>

function quote(v: string) {
  return `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
}

function escapeRegex(v: string) {
  return v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function buildSelector(metric: string, picked: Picked) {
  const matchers = Object.entries(picked)
    .filter(([, vals]) => vals.length)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, vals]) => (vals.length === 1 ? `${k}=${quote(vals[0])}` : `${k}=~${quote(vals.map(escapeRegex).join("|"))}`))
  return matchers.length ? `${metric}{${matchers.join(", ")}}` : metric
}

function useMetricLabels(ds: string, metric: string | null) {
  return useQuery({
    queryKey: ["explore-labels", ds, metric],
    queryFn: ({ signal }) =>
      apiFetch<MetricLabelsResponse>(`/api/explore/labels${qs({ ds, metric })}`, { signal }),
    enabled: !!metric,
    staleTime: 60_000,
  })
}

export function MetricsBrowser({
  ds,
  metrics,
  loading,
  onUse,
  onClose,
}: {
  ds: string
  metrics: MetricInfo[]
  loading: boolean
  onUse: (query: string) => void
  onClose: () => void
}) {
  const [search, setSearch] = React.useState("")
  const [type, setType] = React.useState<MetricType | "all">("all")
  const [selected, setSelected] = React.useState<MetricInfo | null>(null)
  const [picked, setPicked] = React.useState<Picked>({})

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return metrics.filter((m) => (type === "all" || m.type === type) && (!q || m.name.toLowerCase().includes(q)))
  }, [metrics, search, type])

  const labels = useMetricLabels(ds, selected?.name ?? null)

  const select = (m: MetricInfo) => {
    setSelected(m)
    setPicked({})
  }

  const toggle = (label: string, value: string) =>
    setPicked((prev) => {
      const cur = prev[label] ?? []
      return { ...prev, [label]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] }
    })

  const selector = selected ? buildSelector(selected.name, picked) : ""
  const counter = selected?.type === "counter"

  return (
    <div className="mt-3 grid overflow-hidden rounded-[10px] border border-line-2 bg-canvas md:grid-cols-[300px_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col border-line-2 max-md:border-b md:border-r">
        <div className="flex items-center gap-2 px-3 pt-3">
          <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line-2 bg-surface px-2.5 focus-within:border-[#3a3a3a]">
            <Search className="size-3.5 shrink-0 text-ink-4" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search metrics"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] text-ink outline-none placeholder:font-sans placeholder:text-ink-4"
            />
            {search ? (
              <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="text-ink-4 hover:text-ink">
                <X className="size-3.5" />
              </button>
            ) : null}
          </label>
          <span className="shrink-0 font-mono text-[11px] text-ink-4">{filtered.length}</span>
        </div>
        <div className="scrollbar-none flex gap-0.5 overflow-x-auto px-3 py-2.5">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={cn(
                "h-6 shrink-0 rounded-md px-1.5 font-mono text-[11px] transition-colors",
                type === t ? "bg-surface-4 text-ink" : "text-ink-3 hover:text-ink",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="max-h-[340px] min-h-[200px] overflow-y-auto border-t border-line-2 py-1 max-md:max-h-[240px]">
          {loading ? (
            <p className="flex items-center gap-2 px-3 py-3 text-[12.5px] text-ink-3">
              <Loader2 className="size-3.5 animate-spin" /> Loading metrics…
            </p>
          ) : filtered.length === 0 ? (
            <p className="px-3 py-3 text-[12.5px] text-ink-3">No metrics match.</p>
          ) : (
            filtered.slice(0, LIST_LIMIT).map((m) => (
              <button
                key={m.name}
                type="button"
                onClick={() => select(m)}
                title={m.name}
                className={cn(
                  "relative flex h-8 w-full items-center gap-2.5 px-3 text-left font-mono text-[12px] transition-colors",
                  selected?.name === m.name ? "bg-surface-3 text-ink" : "text-ink-2 hover:bg-surface-2",
                )}
              >
                {selected?.name === m.name ? <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-ink" /> : null}
                <span className="min-w-0 flex-1 truncate">{m.name}</span>
                <span className={cn("size-1.5 shrink-0 rounded-full", TYPE_DOT[m.type])} title={m.type} />
              </button>
            ))
          )}
          {filtered.length > LIST_LIMIT ? (
            <p className="px-3 py-2 font-mono text-[11px] text-ink-4">
              Showing {LIST_LIMIT} of {filtered.length}. Type to narrow down.
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
          {selected ? (
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-mono text-[14px] break-all text-ink">{selected.name}</h3>
                <span className={cn("rounded-md border px-1.5 font-mono text-[11px] leading-[18px]", TYPE_CHIP[selected.type])}>
                  {selected.type}
                </span>
              </div>
              <p className="mt-1 text-[12.5px] text-ink-3">{selected.help || "No description from Prometheus."}</p>
            </div>
          ) : (
            <p className="pt-1 text-[13px] text-ink-3">Pick a metric to see its labels and build a query.</p>
          )}
          <button
            type="button"
            aria-label="Close metrics browser"
            onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        {selected ? (
          <>
            <div className="max-h-[300px] min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {labels.isPending ? (
                <p className="flex items-center gap-2 text-[12.5px] text-ink-3">
                  <Loader2 className="size-3.5 animate-spin" /> Loading labels…
                </p>
              ) : labels.isError ? (
                <p className="font-mono text-[12px] text-red">
                  {labels.error instanceof Error ? labels.error.message : "Couldn't load labels"}
                </p>
              ) : labels.data.labels.length === 0 ? (
                <p className="text-[12.5px] text-ink-3">No series in the last hour.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <p className="font-mono text-[10.5px] tracking-[0.05em] text-ink-4 uppercase">
                    Labels · {labels.data.series}
                    {labels.data.truncated ? "+" : ""} series in the last hour
                  </p>
                  {labels.data.labels.map((l) => (
                    <div key={l.name} className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
                      <span className="truncate pt-0.5 font-mono text-[12.5px] text-ink-2" title={l.name}>
                        {l.name}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {l.values.map((v) => {
                          const on = picked[l.name]?.includes(v)
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() => toggle(l.name, v)}
                              aria-pressed={on}
                              className={cn(
                                "max-w-full truncate rounded-md border px-2 font-mono text-[11.5px] leading-[22px] transition-colors",
                                on
                                  ? "border-[#5a5a5a] bg-surface-4 text-ink"
                                  : "border-line-2 bg-surface text-ink-3 hover:border-[#3a3a3a] hover:text-ink",
                              )}
                            >
                              {v || '""'}
                            </button>
                          )
                        })}
                        {l.total > l.values.length ? (
                          <span className="px-1 font-mono text-[11.5px] leading-[24px] text-ink-4">+{l.total - l.values.length}</span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-line-2 px-4 py-3">
              <code className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-2" title={selector}>
                {counter ? `rate(${selector}[5m])` : selector}
              </code>
              {counter ? (
                <button
                  type="button"
                  onClick={() => onUse(selector)}
                  className="inline-flex h-8 items-center rounded-lg px-2.5 text-[12.5px] text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink"
                >
                  Use without rate()
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onUse(counter ? `rate(${selector}[5m])` : selector)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-3 text-[12.5px] text-ink transition-colors hover:bg-surface-3"
              >
                <CornerDownLeft className="size-3.5" />
                Use in query
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}
