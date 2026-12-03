"use client"

import * as React from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { ArrowUpRight, BookOpen, Cpu, HardDrive, History, MemoryStick, Network, Play, Radar, X } from "lucide-react"
import { useQueryStates } from "nuqs"

import { cn } from "@/lib/utils"
import { Segmented } from "@/components/montic/controls"
import { Panel } from "@/components/montic/panel"
import { EmptyState, ErrorState, Skeleton, StateButton } from "@/components/montic/states"
import { NoDataSourceState } from "@/components/servers/live-status"
import { formatStep } from "@/components/overview/chart-utils"
import { Switch } from "@/components/ui/switch"
import { useLiveSettings } from "@/hooks/use-live-settings"
import { ApiError, apiFetch, qs } from "@/lib/api-client"
import { seriesName, type ExploreMode, type ExploreResponse, type MetricsResponse } from "@/lib/explore"
import { exploreSearchParams } from "@/lib/search-params"
import { clearHistory, rememberQuery, useHistory } from "./history"
import { MetricsBrowser } from "./metrics-browser"
import { QueryEditor } from "./query-editor"
import { SeriesChart, type ChartSeries } from "./series-chart"
import { colorAt, formatValue, legendName, varyingLabels } from "./format"

const URL_OPTIONS = { history: "push", shallow: true, clearOnDefault: true } as const

const EXAMPLES = [
  { title: "CPU usage per server", icon: Cpu, q: '100 - avg by (instance) (rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100' },
  { title: "Memory used", icon: MemoryStick, q: "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100" },
  { title: "Disk used on /", icon: HardDrive, q: '(1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) * 100' },
  { title: "Network received", icon: Network, q: 'sum by (instance) (rate(node_network_receive_bytes_total{device!="lo"}[5m]))' },
  { title: "Targets that are down", icon: Radar, q: "up == 0" },
] as const

function useMetrics(ds: string) {
  return useQuery({
    queryKey: ["explore-metrics", ds],
    queryFn: ({ signal }) => apiFetch<MetricsResponse>(`/api/explore/metrics${qs({ ds })}`, { signal }),
    staleTime: 5 * 60_000,
  })
}

export function ExploreView() {
  const [{ q, mode }, setParams] = useQueryStates(exploreSearchParams, URL_OPTIONS)
  const { ds, range, refetchInterval } = useLiveSettings()
  const metrics = useMetrics(ds)

  const result = useQuery({
    queryKey: ["explore", { ds, q, mode, range }],
    queryFn: ({ signal }) =>
      apiFetch<ExploreResponse>("/api/explore/query", {
        method: "POST",
        body: JSON.stringify({ ds: ds || undefined, query: q, mode, range }),
        signal,
      }),
    enabled: q.trim().length > 0,
    refetchInterval,
    placeholderData: keepPreviousData,
    retry: false,
  })

  const run = (text: string) => {
    const query = text.trim()
    if (!query) return
    rememberQuery(query)
    if (query === q) void result.refetch()
    else void setParams({ q: query })
  }

  return (
    <div className="flex flex-col gap-3 p-3 md:gap-4 md:p-4">
      <QueryPanel
        key={q}
        initial={q}
        ds={ds}
        mode={mode}
        onMode={(m) => void setParams({ mode: m })}
        onRun={run}
        onClear={() => void setParams({ q: null })}
        metrics={metrics.data?.metrics ?? []}
        metricsLoading={metrics.isPending}
        result={q ? result.data : undefined}
        fetching={result.isFetching}
      />
      {q ? <Results key={`${q}-${mode}`} query={result} onRetry={() => void result.refetch()} /> : <Welcome onPick={run} />}
    </div>
  )
}

function QueryPanel({
  initial,
  ds,
  mode,
  onMode,
  onRun,
  onClear,
  metrics,
  metricsLoading,
  result,
  fetching,
}: {
  initial: string
  ds: string
  mode: ExploreMode
  onMode: (m: ExploreMode) => void
  onRun: (q: string) => void
  onClear: () => void
  metrics: MetricsResponse["metrics"]
  metricsLoading: boolean
  result: ExploreResponse | undefined
  fetching: boolean
}) {
  const [draft, setDraft] = React.useState(initial)
  const [browsing, setBrowsing] = React.useState(false)
  const editorRef = React.useRef<HTMLTextAreaElement>(null)

  const use = (query: string) => {
    setDraft(query)
    setBrowsing(false)
    requestAnimationFrame(() => {
      const el = editorRef.current
      el?.focus()
      el?.setSelectionRange(query.length, query.length)
    })
  }

  return (
    <Panel className="overflow-visible p-3 md:p-4">
      <div className="flex items-start gap-2.5">
        <QueryEditor
          value={draft}
          onChange={setDraft}
          onRun={() => onRun(draft)}
          onClear={onClear}
          metrics={metrics}
          autoFocus={!initial}
          inputRef={editorRef}
        />
        <button
          type="button"
          onClick={() => onRun(draft)}
          disabled={!draft.trim()}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[10px] bg-[#ededed] px-4 text-[13.5px] font-medium text-[#111] transition-colors hover:bg-white active:translate-y-px disabled:opacity-40"
        >
          <Play className={cn("size-4", fetching && "animate-pulse")} strokeWidth={2.2} />
          <span className="max-sm:sr-only">Run query</span>
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Segmented<ExploreMode>
          items={[
            { value: "range", label: "Range" },
            { value: "instant", label: "Instant" },
          ]}
          value={mode}
          onValueChange={onMode}
        />
        <button
          type="button"
          onClick={() => setBrowsing((v) => !v)}
          aria-expanded={browsing}
          className={cn(
            "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] transition-colors",
            browsing ? "border-[#3a3a3a] bg-surface-4 text-ink" : "border-line-2 bg-surface text-ink-2 hover:text-ink",
          )}
        >
          <BookOpen className="size-3.5" />
          Metrics
        </button>
        {result ? (
          <>
            <Meta label="step">{result.mode === "range" ? formatStep(result.step) : "—"}</Meta>
            <Meta label="data source">{result.data_source.name}</Meta>
          </>
        ) : null}
        <span className="font-mono text-[11px] text-ink-4 max-md:hidden">Enter to run · Shift + Enter for a new line</span>
        {result ? (
          <span className="ml-auto font-mono text-[11.5px] text-ink-3">
            {result.total_series} series{result.mode === "range" ? ` · ${countPoints(result)} points` : ""} · {result.took_ms}ms
          </span>
        ) : null}
      </div>
      {browsing ? (
        <MetricsBrowser ds={ds} metrics={metrics} loading={metricsLoading} onUse={use} onClose={() => setBrowsing(false)} />
      ) : null}
    </Panel>
  )
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span className="font-mono text-[12px]">
      <span className="text-ink-4">{label}</span> <span className="text-ink">{children}</span>
    </span>
  )
}

function countPoints(r: Extract<ExploreResponse, { mode: "range" }>) {
  return r.series.reduce((a, s) => a + s.samples.length, 0)
}

type View = "graph" | "table" | "json"

function Results({
  query,
  onRetry,
}: {
  query: { data?: ExploreResponse; error: unknown; isPending: boolean }
  onRetry: () => void
}) {
  const { data, error, isPending } = query
  const [view, setView] = React.useState<View>("graph")
  const [stacked, setStacked] = React.useState(false)
  const [hidden, setHidden] = React.useState<ReadonlySet<string>>(new Set())

  if (error && !data) {
    if (error instanceof ApiError && error.code === "no_data_source") {
      return (
        <Panel>
          <NoDataSourceState what="query results" />
        </Panel>
      )
    }
    return (
      <Panel>
        <ErrorState
          title="Query failed"
          message={error instanceof Error ? error.message : String(error)}
          action={<StateButton onClick={onRetry}>Try again</StateButton>}
        />
      </Panel>
    )
  }

  if (isPending || !data) {
    return (
      <Panel className="h-[440px] p-4">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="mt-6 h-[340px] w-full" />
      </Panel>
    )
  }

  if (data.series.length === 0) {
    return (
      <Panel>
        <EmptyState
          title="No data"
          description="The query ran but returned no series. Check the metric name and label filters, or pick a longer time range."
        />
      </Panel>
    )
  }

  const isRange = data.mode === "range"
  const current: View = !isRange && view === "graph" ? "table" : view

  return (
    <>
      <Panel className="flex flex-col">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-3.5">
          <Segmented<View>
            items={[
              ...(isRange ? [{ value: "graph" as const, label: "Graph" }] : []),
              { value: "table", label: "Table" },
              { value: "json", label: "Raw JSON" },
            ]}
            value={current}
            onValueChange={setView}
          />
          {data.truncated ? (
            <span className="font-mono text-[11.5px] text-yellow">
              showing the first {data.series.length} of {data.total_series} series
            </span>
          ) : null}
          {error ? <span className="font-mono text-[11.5px] text-red">last refresh failed</span> : null}
          {isRange && current === "graph" ? (
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-[12.5px] text-ink-2">
              Stacked
              <Switch size="sm" checked={stacked} onCheckedChange={setStacked} />
            </label>
          ) : null}
        </div>
        {current === "graph" && isRange ? (
          <div className="relative mt-2 h-[360px]">
            <SeriesChart series={chartSeries(data, hidden)} start={data.start} end={data.end} stacked={stacked} />
          </div>
        ) : current === "json" ? (
          <pre className="m-4 max-h-[480px] overflow-auto rounded-lg bg-canvas p-3 font-mono text-[12px] leading-5 text-ink-2">
            {JSON.stringify(data.series, null, 2)}
          </pre>
        ) : (
          <InstantTable data={data} />
        )}
      </Panel>
      {isRange && current === "graph" ? (
        <SeriesTable
          data={data}
          hidden={hidden}
          onToggle={(key) =>
            setHidden((prev) => {
              const next = new Set(prev)
              if (next.has(key)) next.delete(key)
              else next.add(key)
              return next
            })
          }
          onOnly={(key) => setHidden(new Set(data.series.map(seriesKey).filter((k) => k !== key)))}
          onAll={() => setHidden(new Set())}
        />
      ) : null}
    </>
  )
}

function seriesKey(s: { labels: Record<string, string> }) {
  return seriesName(s.labels)
}

function chartSeries(data: Extract<ExploreResponse, { mode: "range" }>, hidden: ReadonlySet<string>): ChartSeries[] {
  const varying = varyingLabels(data.series.map((s) => s.labels))
  return data.series.flatMap((s, i) => {
    const key = seriesKey(s)
    if (hidden.has(key)) return []
    return [{ key, label: legendName(s.labels, varying), color: colorAt(i), samples: s.samples }]
  })
}

function stats(values: number[]) {
  if (!values.length) return { min: null, avg: null, max: null, last: null }
  let min = Infinity
  let max = -Infinity
  let sum = 0
  for (const v of values) {
    if (v < min) min = v
    if (v > max) max = v
    sum += v
  }
  return { min, avg: sum / values.length, max, last: values[values.length - 1] }
}

function SeriesTable({
  data,
  hidden,
  onToggle,
  onOnly,
  onAll,
}: {
  data: Extract<ExploreResponse, { mode: "range" }>
  hidden: ReadonlySet<string>
  onToggle: (key: string) => void
  onOnly: (key: string) => void
  onAll: () => void
}) {
  const varying = React.useMemo(() => varyingLabels(data.series.map((s) => s.labels)), [data])
  const rows = React.useMemo(
    () =>
      data.series.map((s, i) => ({
        key: seriesKey(s),
        label: legendName(s.labels, varying),
        color: colorAt(i),
        ...stats(s.samples.map((p) => p.value)),
      })),
    [data, varying],
  )
  const cols = "grid grid-cols-[minmax(0,1fr)_repeat(2,72px)] md:grid-cols-[minmax(0,1fr)_repeat(4,104px)]"
  const wide = "max-md:hidden"
  return (
    <Panel>
      <div className={cn(cols, "items-center border-b border-line px-4 py-2.5 font-mono text-[10.5px] tracking-[0.04em] text-ink-4 uppercase")}>
        <span className="flex items-center gap-3">
          Series
          {hidden.size ? (
            <button type="button" onClick={onAll} className="normal-case tracking-normal text-ink-3 hover:text-ink">
              show all
            </button>
          ) : null}
        </span>
        <span className={cn("text-right", wide)}>min</span>
        <span className={cn("text-right", wide)}>avg</span>
        <span className="text-right">max</span>
        <span className="text-right">last</span>
      </div>
      <div className="max-h-[360px] overflow-y-auto">
        {rows.map((r) => {
          const off = hidden.has(r.key)
          return (
            <button
              key={r.key}
              type="button"
              title="Click to hide or show · double-click to show only this series"
              onClick={() => onToggle(r.key)}
              onDoubleClick={() => onOnly(r.key)}
              className={cn(
                cols,
                "w-full items-center border-b border-[#1c1c1c] px-4 py-2.5 text-left font-mono text-[12.5px] transition-colors last:border-b-0 hover:bg-surface-2",
                off && "opacity-40",
              )}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: off ? "#3a3a3a" : r.color }} />
                <span className="truncate text-ink-2">{r.label}</span>
              </span>
              <span className={cn("text-right text-ink-2", wide)}>{formatValue(r.min)}</span>
              <span className={cn("text-right text-ink-2", wide)}>{formatValue(r.avg)}</span>
              <span className="text-right text-ink">{formatValue(r.max)}</span>
              <span className="text-right text-ink">{formatValue(r.last)}</span>
            </button>
          )
        })}
      </div>
    </Panel>
  )
}

function InstantTable({ data }: { data: ExploreResponse }) {
  const rows = React.useMemo(
    () =>
      data.mode === "instant"
        ? data.series.map((s) => ({ key: seriesKey(s), labels: s.labels, value: s.value, raw: s.raw }))
        : data.series.map((s) => {
            const last = s.samples[s.samples.length - 1]
            return { key: seriesKey(s), labels: s.labels, value: last?.value ?? null, raw: last ? String(last.value) : "" }
          }),
    [data],
  )
  const max = Math.max(0, ...rows.map((r) => Math.abs(r.value ?? 0)))
  return (
    <div className="mt-3 max-h-[560px] overflow-y-auto border-t border-line">
      {rows.map((r) => (
        <div
          key={r.key}
          className="grid grid-cols-[minmax(0,1fr)_110px] items-center gap-4 border-b border-[#1c1c1c] px-4 py-2.5 last:border-b-0 md:grid-cols-[minmax(0,1fr)_120px_200px]"
        >
          <LabelSet labels={r.labels} />
          <span className="text-right font-mono text-[13px] text-ink" title={r.raw}>
            {r.value === null ? r.raw : formatValue(r.value)}
          </span>
          <span className="h-1.5 overflow-hidden rounded-full bg-surface-3 max-md:hidden">
            <span
              className="block h-full rounded-full bg-violet/85"
              style={{ width: `${max ? (Math.abs(r.value ?? 0) / max) * 100 : 0}%` }}
            />
          </span>
        </div>
      ))}
    </div>
  )
}

function LabelSet({ labels }: { labels: Record<string, string> }) {
  const { __name__: name, ...rest } = labels
  const entries = Object.entries(rest).sort(([a], [b]) => a.localeCompare(b))
  return (
    <span className="min-w-0 font-mono text-[12.5px] leading-5 break-all">
      {name ? <span className="text-ink">{name}</span> : null}
      {entries.length ? (
        <>
          <span className="text-ink-4">{"{"}</span>
          {entries.map(([k, v], i) => (
            <React.Fragment key={k}>
              <span className="text-ink-3">{k}</span>
              <span className="text-ink-4">=</span>
              <span className="text-green-2">&quot;{v}&quot;</span>
              {i < entries.length - 1 ? <span className="text-ink-4">, </span> : null}
            </React.Fragment>
          ))}
          <span className="text-ink-4">{"}"}</span>
        </>
      ) : name ? null : (
        <span className="text-ink-4">{"{}"}</span>
      )}
    </span>
  )
}

function Welcome({ onPick }: { onPick: (q: string) => void }) {
  const history = useHistory()
  return (
    <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Panel className="order-2 lg:order-1">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
          <h2 className="text-sm font-medium text-ink">
            Recent queries <span className="ml-2 font-mono text-[11px] font-normal text-ink-4">kept in this browser</span>
          </h2>
          {history.length ? (
            <button type="button" onClick={clearHistory} className="inline-flex items-center gap-1 text-[12px] text-ink-3 hover:text-ink">
              <X className="size-3.5" /> Clear
            </button>
          ) : null}
        </div>
        {history.length ? (
          <div className="border-t border-line">
            {history.map((h) => (
              <button
                key={h.q}
                type="button"
                onClick={() => onPick(h.q)}
                className="flex w-full items-center gap-3 border-b border-[#1c1c1c] px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-surface-2"
              >
                <History className="size-4 shrink-0 text-ink-4" />
                <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-ink-2">{h.q}</span>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={History}
            title="No queries yet"
            description="Queries you run show up here so you can run them again."
            className="py-10"
          />
        )}
      </Panel>
      <div className="order-1 flex flex-col gap-2 lg:order-2">
        <p className="px-1 font-mono text-[10.5px] tracking-[0.06em] text-ink-4 uppercase">Try an example</p>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.title}
            type="button"
            onClick={() => onPick(ex.q)}
            className="group flex items-center gap-3 rounded-[10px] border border-line-2 bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-3 text-ink-2">
              <ex.icon className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-ink">{ex.title}</span>
              <span className="block truncate font-mono text-[11px] text-ink-4">{ex.q}</span>
            </span>
            <ArrowUpRight className="size-4 shrink-0 text-ink-4 transition-colors group-hover:text-ink" />
          </button>
        ))}
      </div>
    </div>
  )
}
