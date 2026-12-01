"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronDown, ChevronRight, Crosshair, Server } from "lucide-react"
import { useQueryStates } from "nuqs"
import { useQuery, type UseQueryResult } from "@tanstack/react-query"

import { cn } from "@/lib/utils"
import { FilterDropdown, type DropdownOption } from "@/components/montic/filter-dropdown"
import { Segmented, SearchInput, StatusChip, StatusDot, type StatusTone } from "@/components/montic/controls"
import { FilterBar, Panel, PanelHeader, SummaryStrip, type SummaryItem } from "@/components/montic/panel"
import { EmptyState, Skeleton } from "@/components/montic/states"
import { AddDialogLink, NoDataSourceState, QueryErrorState, UpdatedAgo, useNow } from "@/components/servers/live-status"
import { useLiveSettings } from "@/hooks/use-live-settings"
import { apiFetch, qs } from "@/lib/api-client"
import {
  filterOptions,
  targetsDefaults,
  targetsSearchParams,
  type TargetGroup,
  type TargetJobFilter,
  type TargetStateFilter,
} from "@/lib/search-params"
import {
  HISTORY_LENGTH,
  formatAgo,
  formatClock,
  formatDuration,
  type ScrapeOutcome,
  type TargetDTO,
  type TargetsResponse,
  type TargetState,
} from "@/lib/mock/targets"

function useTargets() {
  const { ds, refetchInterval } = useLiveSettings()
  return useQuery({
    queryKey: ["targets", ds],
    queryFn: ({ signal }) => apiFetch<TargetsResponse>(`/api/targets${qs({ ds })}`, { signal }),
    refetchInterval,
  })
}

type TargetsQuery = UseQueryResult<TargetsResponse>

type Group = {
  key: string
  name: string
  items: TargetDTO[]
  meta?: string
}

const COLS = "md:grid md:grid-cols-[24px_250px_130px_minmax(150px,1fr)_80px_100px_80px_277px]"

const GROUP_OPTIONS: { value: TargetGroup; label: string }[] = [
  { value: "job", label: "job" },
  { value: "state", label: "state" },
  { value: "none", label: "none" },
]

const STATE_ORDER: TargetState[] = ["up", "slow", "down", "pending", "unknown"]

const TONE: Record<TargetState, StatusTone> = {
  up: "up",
  slow: "slow",
  down: "down",
  pending: "neutral",
  unknown: "neutral",
}

type TargetsFilters = {
  q: string
  state: TargetStateFilter
  job: TargetJobFilter
  group: TargetGroup
}

const BAR: Record<ScrapeOutcome, string> = {
  ok: "bg-green",
  slow: "bg-yellow",
  fail: "bg-red",
  none: "bg-surface-4",
}

function plural(n: number, w: string) {
  return `${n} ${w}${n === 1 ? "" : "s"}`
}

function summarize(items: TargetDTO[]) {
  const c: Record<TargetState, number> = { up: 0, slow: 0, down: 0, pending: 0, unknown: 0 }
  items.forEach((i) => c[i.state]++)
  const n = items.length
  const base = plural(n, "target")
  if (c.up === n) return `${base} · ${n === 1 ? "1 up" : "all up"}`
  const parts = STATE_ORDER.filter((s) => c[s]).map((s) => `${c[s]} ${s}`)
  return `${base} · ${parts.join(" · ")}`
}

const expandable = (t: TargetDTO) => t.state === "down" || t.state === "pending"

function TargetsFilterBar({
  values: { q, state, job },
  onChange,
  data,
  updatedAt = 0,
  fetching,
}: {
  values: TargetsFilters
  onChange?: (patch: Partial<TargetsFilters>) => void
  data?: TargetsResponse
  updatedAt?: number
  fetching?: boolean
}) {
  const s = data?.data_source ? data.summary : undefined
  const n = (label: string, v?: number) => (v === undefined ? label : `${label} ${v}`)
  const jobs = data?.jobs ?? []

  const jobOptions: DropdownOption<TargetJobFilter>[] = [
    { value: "all", label: jobs.length ? `all (${jobs.length})` : "all" },
    ...jobs.map((j) => ({ value: j.job, label: j.job, hint: String(j.total) })),
  ]
  if (job !== "all" && !jobs.some((j) => j.job === job)) jobOptions.push({ value: job, label: job })

  const stateItems: { value: TargetStateFilter; label: string; dot?: string }[] = [
    { value: "all", label: n("All", s?.total) },
    { value: "up", label: n("Up", s?.up), dot: "bg-green" },
    { value: "slow", label: n("Slow", s?.slow), dot: "bg-yellow" },
    { value: "down", label: n("Down", s?.down), dot: "bg-red" },
  ]
  if ((s?.pending ?? 0) > 0 || state === "pending") {
    stateItems.push({ value: "pending", label: n("Pending", s?.pending), dot: "bg-ink-3" })
  }

  return (
    <FilterBar right={<UpdatedAgo updatedAt={updatedAt} fetching={fetching} />}>
      <SearchInput
        placeholder="Search endpoints, servers or labels…"
        className="w-[220px] md:w-[300px]"
        value={q}
        onChange={(v) => onChange?.({ q: v })}
      />
      <Segmented value={state} onValueChange={(v) => onChange?.({ state: v })} items={stateItems} />
      <FilterDropdown<TargetJobFilter>
        label="job"
        heading="Job"
        value={job}
        onValueChange={(v) => onChange?.({ job: v })}
        options={jobOptions}
        menuClassName="max-h-80 overflow-y-auto"
      />
    </FilterBar>
  )
}

function toggleIn(set: Set<string>, key: string) {
  const next = new Set(set)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  return next
}

function TargetsPanel({
  values: { q: query, state, job, group: groupBy },
  data,
  onGroupChange,
}: {
  values: TargetsFilters
  data: TargetsResponse
  onGroupChange?: (group: TargetGroup) => void
}) {
  const now = useNow(5000)
  const [collapsed, setCollapsed] = React.useState<Set<string>>(() => new Set())
  const [toggledDetails, setToggledDetails] = React.useState<Set<string>>(() => new Set())

  const [prevGroupBy, setPrevGroupBy] = React.useState(groupBy)
  if (prevGroupBy !== groupBy) {
    setPrevGroupBy(groupBy)
    setCollapsed(new Set())
  }

  const all = data.targets
  const detailsOpenByDefault = data.summary.down <= 3

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter((t) => {
      if (state !== "all" && t.state !== state) return false
      if (job !== "all" && t.job !== job) return false
      if (!q) return true
      return (
        t.instance.toLowerCase().includes(q) ||
        t.scrape_url.toLowerCase().includes(q) ||
        t.job.toLowerCase().includes(q) ||
        Boolean(t.server?.name.toLowerCase().includes(q)) ||
        Object.entries(t.labels).some(
          ([k, v]) => v.toLowerCase().includes(q) || `${k}=${v}`.toLowerCase().includes(q),
        )
      )
    })
  }, [all, query, state, job])

  const groups: Group[] = React.useMemo(() => {
    if (groupBy === "none") return [{ key: "__all", name: "", items: filtered }]
    if (groupBy === "state") {
      return STATE_ORDER.map((s) => ({ key: s, name: s, items: filtered.filter((t) => t.state === s) })).filter(
        (g) => g.items.length,
      )
    }
    return data.jobs
      .map((j) => ({
        key: j.job,
        name: j.job,
        items: filtered.filter((t) => t.job === j.job),
        meta: [j.metrics_path, `every ${j.scrape_interval}`, `timeout ${j.scrape_timeout}`].filter(Boolean).join(" · "),
      }))
      .filter((g) => g.items.length)
  }, [filtered, groupBy, data.jobs])

  const headerGroups = groupBy !== "none"
  const anyOpen = groups.some((g) => !collapsed.has(g.key))

  const toggleGroup = (key: string) => setCollapsed((prev) => toggleIn(prev, key))
  const toggleAll = () => setCollapsed(anyOpen ? new Set(groups.map((g) => g.key)) : new Set())
  const toggleDetail = (key: string) => setToggledDetails((prev) => toggleIn(prev, key))
  const detailOpen = (t: TargetDTO) => {
    const byDefault = t.state === "down" && detailsOpenByDefault
    return byDefault !== toggledDetails.has(t.key)
  }

  const jobCount = new Set(filtered.map((t) => t.job)).size
  const promUrl = data.data_source?.url.replace(/\/+$/, "")

  return (
    <Panel>
      <PanelHeader
        title="All targets"
        query={`GET /api/v1/targets · ${plural(data.jobs.length, "job")} · ${plural(all.length, "endpoint")}`}
        actions={
          <>
            <button
              type="button"
              onClick={toggleAll}
              className="h-7 cursor-pointer rounded-md px-2 text-[13px] text-ink-2 transition-colors hover:text-ink md:mr-2"
            >
              {anyOpen ? "Collapse all" : "Expand all"}
            </button>
            <FilterDropdown
              label="group"
              heading="Group by"
              align="end"
              value={groupBy}
              onValueChange={onGroupChange}
              options={GROUP_OPTIONS}
            />
          </>
        }
      />

      <div className="mt-3 md:overflow-x-auto">
        <div className="md:min-w-[1100px]">
          <TableHead />

          {groups.length === 0 || filtered.length === 0 ? (
            <div className="px-4 py-10 text-center font-mono text-xs text-ink-3">
              No targets match the current filters
            </div>
          ) : (
            groups.map((g) => {
              const open = !headerGroups || !collapsed.has(g.key)
              return (
                <div key={g.key}>
                  {headerGroups ? (
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggleGroup(g.key)}
                      className="flex min-h-8 w-full cursor-pointer items-center bg-[#171717] px-3 text-left transition-colors hover:bg-[#1b1b1b] md:px-4"
                    >
                      <span className="w-6 text-ink-2">
                        {open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                      </span>
                      <span className="mr-3 shrink-0 truncate text-[13px] text-ink md:mr-0 md:w-[110px] md:pr-2">
                        {g.name}
                      </span>
                      <span className="min-w-0 truncate font-mono text-[11.5px] text-ink-3">{summarize(g.items)}</span>
                      {g.meta ? (
                        <span className="ml-auto hidden pl-3 font-mono text-[11px] whitespace-nowrap text-ink-4 md:block">
                          {g.meta}
                        </span>
                      ) : null}
                    </button>
                  ) : null}
                  {open
                    ? g.items.map((t) => (
                        <TargetRow
                          key={t.key}
                          t={t}
                          now={now}
                          detailOpen={expandable(t) && detailOpen(t)}
                          onToggleDetail={() => toggleDetail(t.key)}
                        />
                      ))
                    : null}
                </div>
              )
            })
          )}
        </div>
      </div>

      <div className="flex h-[34px] items-center justify-between gap-3 border-t border-line px-4">
        <span className="truncate font-mono text-[11.5px] text-ink-4">
          Showing {plural(filtered.length, "target")} in {plural(jobCount, "job")}
        </span>
        {promUrl ? (
          <a
            href={`${promUrl}/targets`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 text-[13px] text-ink-2 transition-colors hover:text-ink"
          >
            Open in Prometheus ↗
          </a>
        ) : null}
      </div>
    </Panel>
  )
}

function TableHead() {
  return (
    <div
      className={cn(
        COLS,
        "hidden h-7 items-center border-y border-line bg-[#111111] px-4 font-mono text-[10.5px] tracking-[0.04em] text-ink-4 uppercase",
      )}
    >
      <span />
      <span>Endpoint</span>
      <span>Server</span>
      <span>Labels</span>
      <span>State</span>
      <span>Last scrape</span>
      <span className="text-right">Duration</span>
      <span className="pl-[100px]">Last {HISTORY_LENGTH} scrapes</span>
    </div>
  )
}

function TargetsPanelSkeleton() {
  return (
    <Panel>
      <PanelHeader
        title="All targets"
        query="GET /api/v1/targets"
        actions={<Skeleton className="h-7 w-36" />}
      />
      <div className="mt-3 md:overflow-x-auto">
        <div className="md:min-w-[1100px]">
          <TableHead />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="border-b border-[#1c1c1c]">
              <div className={cn(COLS, "hidden h-10 items-center px-4 md:grid")}>
                <Skeleton className="size-1.5 rounded-full" />
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-4.5 w-20" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4.5 w-10" />
                <Skeleton className="h-3.5 w-14" />
                <Skeleton className="ml-auto h-3.5 w-10" />
                <Skeleton className="ml-[100px] h-4 w-[177px]" />
              </div>
              <div className="flex flex-col gap-2 px-3 py-2.5 md:hidden">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex h-[34px] items-center border-t border-line px-4">
        <Skeleton className="h-3 w-40" />
      </div>
    </Panel>
  )
}

function summaryItems(data: TargetsResponse | undefined, loading: boolean): SummaryItem[] {
  const s = data?.data_source ? data.summary : undefined
  const value = (v: () => React.ReactNode) => (loading ? <Skeleton className="my-1 h-5 w-14" /> : s ? v() : "—")
  return [
    { label: "Targets", value: value(() => s!.total), suffix: s?.pending ? `${s.pending} pending` : undefined },
    { label: "Up", value: value(() => s!.up), valueClass: s ? "text-green-2" : undefined },
    { label: "Slow", value: value(() => s!.slow), valueClass: s ? "text-yellow" : undefined },
    { label: "Down", value: value(() => s!.down), valueClass: s ? "text-red" : undefined },
    {
      label: "Avg duration",
      value: value(() => (s!.avg_duration_ms === null ? "—" : `${Math.round(s!.avg_duration_ms)} ms`)),
    },
    {
      label: "Scrape interval",
      value: value(() => s!.interval ?? "—"),
      suffix: s?.timeout ? `timeout ${s.timeout}` : undefined,
    },
  ]
}

function TargetsBody({
  values,
  query,
  onGroupChange,
}: {
  values: TargetsFilters
  query?: TargetsQuery
  onGroupChange?: (group: TargetGroup) => void
}) {
  const data = query?.data
  const loading = !query || query.isPending

  let content: React.ReactNode
  if (loading) {
    content = <TargetsPanelSkeleton />
  } else if (!data) {
    content = (
      <Panel>
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Panel>
    )
  } else if (!data.data_source) {
    content = (
      <Panel>
        <NoDataSourceState what="scrape targets" />
      </Panel>
    )
  } else if (data.targets.length === 0) {
    content = (
      <Panel>
        <EmptyState
          icon={Crosshair}
          title="No scrape targets"
          description={
            <>
              <span className="font-mono text-ink-2">{data.data_source.name}</span> has no active targets yet. Add one
              here or in your prometheus.yml.
            </>
          }
          action={<AddDialogLink value="target">Add target</AddDialogLink>}
        />
      </Panel>
    )
  } else {
    content = <TargetsPanel values={values} data={data} onGroupChange={onGroupChange} />
  }

  return (
    <div className="flex flex-col gap-3 px-3 pb-3 md:gap-4 md:px-4 md:pb-4">
      <SummaryStrip items={summaryItems(data, loading)} />
      {query?.isError && data ? (
        <p className="truncate font-mono text-[11.5px] text-red" title={query.error?.message}>
          Refresh failed · showing data from the last successful update · {query.error?.message}
        </p>
      ) : null}
      {content}
    </div>
  )
}

function TargetsFilterBarFromUrl() {
  const [values, setValues] = useQueryStates(targetsSearchParams, filterOptions)
  const query = useTargets()
  return (
    <TargetsFilterBar
      values={values}
      onChange={setValues}
      data={query.data}
      updatedAt={query.dataUpdatedAt}
      fetching={query.isFetching}
    />
  )
}

function TargetsBodyFromUrl() {
  const [values, setValues] = useQueryStates(targetsSearchParams, filterOptions)
  const query = useTargets()
  return <TargetsBody values={values} query={query} onGroupChange={(group) => setValues({ group })} />
}

export function TargetsView() {
  return (
    <>
      <React.Suspense fallback={<TargetsFilterBar values={targetsDefaults} />}>
        <TargetsFilterBarFromUrl />
      </React.Suspense>

      <React.Suspense fallback={<TargetsBody values={targetsDefaults} />}>
        <TargetsBodyFromUrl />
      </React.Suspense>
    </>
  )
}

function SourceChip({ t }: { t: TargetDTO }) {
  const montic = t.source === "montic"
  return (
    <span
      title={
        montic
          ? "Managed by montic (served to Prometheus via http_sd) · editable"
          : "Defined in Prometheus config / service discovery · read-only here"
      }
      className={cn(
        "shrink-0 rounded-[5px] border px-1.5 font-mono text-[10px] leading-4",
        montic ? "border-pink/30 bg-pink/10 text-pink" : "border-[#262626] text-ink-4",
      )}
    >
      {montic ? "montic" : "prometheus.yml"}
    </span>
  )
}

function ServerLink({ t }: { t: TargetDTO }) {
  if (!t.server) return <span className="font-mono text-[12px] text-ink-4">—</span>
  const s = t.server
  return (
    <Link
      href={`/${qs({ job: s.job, instance: s.instance })}`}
      onClick={(e) => e.stopPropagation()}
      title={`Open ${s.name} in Overview`}
      className="inline-flex h-5.5 max-w-full min-w-0 items-center gap-1 rounded-md border border-line-2 bg-surface-2 px-1.5 text-[12px] text-ink-2 transition-colors hover:border-[#3a3a3a] hover:text-ink"
    >
      <Server className="size-3 shrink-0 text-ink-3" />
      <span className="truncate">{s.name}</span>
      <ArrowUpRight className="size-3 shrink-0 text-ink-4" />
    </Link>
  )
}

function durationText(t: TargetDTO) {
  if (t.state === "pending") return "—"
  if (t.state === "down" && /deadline exceeded|timeout/i.test(t.last_error)) return "timeout"
  return formatDuration(t.last_scrape_duration)
}

function TargetRow({
  t,
  now,
  detailOpen,
  onToggleDetail,
}: {
  t: TargetDTO
  now: number
  detailOpen: boolean
  onToggleDetail: () => void
}) {
  const s = t.state
  const tone = TONE[s]
  const down = s === "down"
  const canExpand = expandable(t)
  const ago = s === "pending" ? "not yet" : formatAgo(t.last_scrape, now)
  const dur = durationText(t)
  const durCls = down ? "text-red" : s === "slow" ? "text-yellow" : "text-ink-2"
  const agoCls = down ? "text-red" : s === "pending" ? "text-ink-4" : "text-ink-2"
  const toggleOnKey = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return
    e.preventDefault()
    onToggleDetail()
  }

  const labels = Object.entries(t.labels).map(([k, v]) => (
    <span
      key={k}
      className="shrink-0 rounded-[5px] border border-[#262626] bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] leading-4 text-ink-2"
    >
      {k}={v}
    </span>
  ))

  const cells = (
    <>
      <span className="flex items-center">
        <StatusDot tone={tone} />
      </span>
      <span className="flex min-w-0 items-center gap-2 pr-3">
        <span className="min-w-0 truncate font-mono text-[13px] text-ink" title={t.scrape_url}>
          {t.instance}
        </span>
        <SourceChip t={t} />
      </span>
      <span className="flex min-w-0 items-center pr-2">
        <ServerLink t={t} />
      </span>
      <span className="flex min-w-0 items-center gap-1.5 overflow-hidden pr-2" title={Object.entries(t.labels).map(([k, v]) => `${k}=${v}`).join(", ")}>
        {labels}
      </span>
      <span className="flex items-center">
        <StatusChip tone={tone}>{s}</StatusChip>
      </span>
      <span className={cn("flex items-center font-mono text-[12.5px]", agoCls)}>{ago}</span>
      <span className={cn("flex items-center justify-end font-mono text-[12.5px]", durCls)}>{dur}</span>
      <span className="flex items-center gap-[3px] pl-[100px]">
        {t.history.map((h, i) => (
          <span key={i} className={cn("h-4 w-1.5 shrink-0 rounded-[1px]", BAR[h])} />
        ))}
      </span>
    </>
  )

  const mobileBody = (
    <>
      <span className="flex items-start gap-2.5">
        <span className="mt-[7px] flex">
          <StatusDot tone={tone} />
        </span>
        <span className="min-w-0 flex-1 font-mono text-[13px] leading-5 break-all text-ink">{t.instance}</span>
        <StatusChip tone={tone}>{s}</StatusChip>
      </span>
      <span className="mt-1.5 flex flex-wrap gap-1.5 pl-4">
        {t.server ? <ServerLink t={t} /> : null}
        <SourceChip t={t} />
        {labels}
      </span>
      <span className="mt-2 flex items-center gap-3 pl-4">
        <span className="font-mono text-[12px] whitespace-nowrap">
          <span className={agoCls}>{ago}</span>
          <span className="text-ink-4"> · </span>
          <span className={durCls}>{dur}</span>
        </span>
        <span className="ml-auto flex items-center gap-[2px]">
          {t.history.map((h, i) => (
            <span key={i} className={cn("h-3 w-1 shrink-0 rounded-[1px]", BAR[h])} />
          ))}
        </span>
      </span>
    </>
  )

  return (
    <div className={cn("border-b border-[#1c1c1c]", down && "bg-red/5")}>
      {canExpand ? (
        <>
          <div
            role="button"
            tabIndex={0}
            aria-expanded={detailOpen}
            onClick={onToggleDetail}
            onKeyDown={toggleOnKey}
            className={cn(COLS, "hidden h-10 w-full cursor-pointer px-4 text-left outline-none focus-visible:bg-white/3 md:grid")}
          >
            {cells}
          </div>
          <div
            role="button"
            tabIndex={0}
            aria-expanded={detailOpen}
            onClick={onToggleDetail}
            onKeyDown={toggleOnKey}
            className="block w-full cursor-pointer px-3 py-2.5 text-left outline-none focus-visible:bg-white/3 md:hidden"
          >
            {mobileBody}
          </div>
        </>
      ) : (
        <>
          <div className={cn(COLS, "hidden h-10 px-4 md:grid")}>{cells}</div>
          <div className="px-3 py-2.5 md:hidden">{mobileBody}</div>
        </>
      )}
      {detailOpen && down ? (
        <div className="mx-3 mb-2 rounded-lg border border-red/20 bg-red/5 px-3 py-2.5 font-mono text-xs leading-[19px] md:mr-4 md:ml-[40px] md:px-4">
          <p className="break-all text-red">{t.last_error || "scrape failed"}</p>
          <p className="break-words text-ink-3">
            {t.last_success
              ? `last success ${formatClock(t.last_success)}`
              : `no successful scrape in the last ${HISTORY_LENGTH}`}{" "}
            · {t.consecutive_failures}
            {t.consecutive_failures >= HISTORY_LENGTH ? "+" : ""} consecutive failures · scrape_timeout{" "}
            {t.scrape_timeout}
          </p>
        </div>
      ) : null}
      {detailOpen && s === "pending" ? (
        <div className="mx-3 mb-2 rounded-lg border border-line-2 bg-surface-2 px-3 py-2.5 font-mono text-xs leading-[19px] md:mr-4 md:ml-[40px] md:px-4">
          <p className="text-ink-2">Waiting for Prometheus to discover this target.</p>
          <p className="break-words text-ink-3">
            montic serves it via http_sd at /api/sd/{t.job} · make sure prometheus.yml has an http_sd_configs entry for
            job &quot;{t.job}&quot; · discovery runs every refresh_interval
          </p>
        </div>
      ) : null}
    </div>
  )
}
