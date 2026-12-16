"use client";

import * as React from "react";
import { LayoutGrid, List } from "lucide-react";
import { useQueryStates } from "nuqs";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { Segmented, SearchInput } from "@/components/montic/controls";
import { FilterDropdown } from "@/components/montic/filter-dropdown";
import { FilterBar, Panel, SummaryStrip, type SummaryItem } from "@/components/montic/panel";
import { Skeleton } from "@/components/montic/states";
import { useLiveSettings } from "@/hooks/use-live-settings";
import { apiFetch, qs } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  filterOptions,
  globalDefaults,
  serversDefaults,
  serversSearchParams,
  type ServerSort,
  type ServerStatusFilter,
  type ServerView,
} from "@/lib/search-params";
import { formatBytes, type ServerDTO, type ServersResponse } from "@/lib/mock/servers";
import { NoDataSourceState, NoServersState, QueryErrorState, UpdatedAgo } from "./live-status";
import { ServerCard, ServerCardSkeleton } from "./server-card";
import { ServerTable, ServerTableSkeleton } from "./server-table";
import { unmarkServer, usePendingServers } from "./server-changes";
import type { ServerActions } from "./server-menu";

const SORTS: { value: ServerSort; label: string }[] = [
  { value: "cpu", label: "CPU usage" },
  { value: "mem", label: "Memory" },
  { value: "disk", label: "Disk" },
  { value: "name", label: "Name" },
  { value: "uptime", label: "Uptime" },
];

const PENDING_REFETCH_MS = 5_000;

function useServers() {
  const { ds, range, refetchInterval } = useLiveSettings();
  const pending = usePendingServers(ds).size > 0;
  const query = useQuery({
    queryKey: ["servers", ds, range],
    queryFn: ({ signal }) => apiFetch<ServersResponse>(`/api/servers${qs({ ds, range })}`, { signal }),
    refetchInterval: pending ? Math.min(refetchInterval || PENDING_REFETCH_MS, PENDING_REFETCH_MS) : refetchInterval,
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[1] === ds ? prev : undefined),
  });
  return { query, ds, range };
}

type ServersQuery = UseQueryResult<ServersResponse>;

function ViewToggle({
  value,
  onChange,
}: {
  value: ServerView;
  onChange?: (v: ServerView) => void;
}) {
  const items = [
    { value: "grid", label: "Grid view", Icon: LayoutGrid },
    { value: "list", label: "List view", Icon: List },
  ] as const;
  return (
    <div className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[#242424] bg-surface p-0.5">
      {items.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          aria-label={label}
          aria-pressed={value === v}
          onClick={() => onChange?.(v)}
          className={cn(
            "grid h-5.5 w-7 place-items-center rounded-md transition-colors",
            value === v ? "bg-surface-4 text-ink" : "text-ink-3 hover:text-ink",
          )}
        >
          <Icon className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

type ServersFilters = {
  q: string;
  status: ServerStatusFilter;
  sort: ServerSort;
  view: ServerView;
};
type SetServersFilters = (patch: Partial<ServersFilters>) => void;

function ServersFilterBar({
  values: { q, status, sort, view },
  onChange,
  counts,
  updatedAt = 0,
  fetching,
}: {
  values: ServersFilters;
  onChange?: SetServersFilters;
  counts?: { all: number; up: number; down: number };
  updatedAt?: number;
  fetching?: boolean;
}) {
  const setView = (v: ServerView) => onChange?.({ view: v });
  const n = (label: string, v?: number) => (v === undefined ? label : `${label} ${v}`);
  return (
    <FilterBar
      right={
        <>
          <UpdatedAgo updatedAt={updatedAt} fetching={fetching} />
          <ViewToggle value={view} onChange={setView} />
        </>
      }
    >
      <SearchInput
        placeholder="Search servers…"
        value={q}
        onChange={(v) => onChange?.({ q: v })}
        className="w-65 max-md:w-48"
      />
      <Segmented
        value={status}
        onValueChange={(v) => onChange?.({ status: v })}
        items={[
          { value: "all", label: n("All", counts?.all) },
          { value: "up", label: n("Up", counts?.up), dot: "bg-green" },
          { value: "down", label: n("Down", counts?.down), dot: "bg-red" },
        ]}
      />
      <FilterDropdown
        label="sort"
        options={SORTS}
        value={sort}
        onValueChange={(v) => onChange?.({ sort: v })}
        heading="Sort by"
      />
      <div className="sm:hidden">
        <ViewToggle value={view} onChange={setView} />
      </div>
    </FilterBar>
  );
}

const pct = (v: number | null) => (v === null ? "—" : `${v.toFixed(1)}%`);

function summaryItems(data: ServersResponse | undefined, loading: boolean): SummaryItem[] {
  const s = data?.data_source ? data.summary : undefined;
  const value = (v: () => React.ReactNode) =>
    loading ? <Skeleton className="my-1 h-5 w-14" /> : s ? v() : "—";
  return [
    { label: "Servers", value: value(() => s!.total) },
    { label: "Up", value: value(() => s!.up), valueClass: s ? "text-green-2" : undefined },
    { label: "Down", value: value(() => s!.down), valueClass: s ? "text-red" : undefined },
    { label: "Avg CPU", value: value(() => pct(s!.avg_cpu)) },
    { label: "Avg memory", value: value(() => pct(s!.avg_mem)) },
    {
      label: "Disk used",
      value: value(() => (s!.disk_total_bytes ? formatBytes(s!.disk_used_bytes) : "—")),
      suffix: s && s.disk_total_bytes ? `of ${formatBytes(s.disk_total_bytes)}` : undefined,
    },
  ];
}

function LoadingResults({ view }: { view: ServerView }) {
  return view === "grid" ? (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <ServerCardSkeleton key={i} />
      ))}
    </div>
  ) : (
    <ServerTableSkeleton rows={3} />
  );
}

function filterServers(all: ServerDTO[], { q, status, sort }: ServersFilters) {
  const needle = q.trim().toLowerCase();
  const list = all.filter(
    (n) =>
      (status === "all" || n.status === status) &&
      (!needle || `${n.name} ${n.instance} ${n.os} ${n.job}`.toLowerCase().includes(needle)),
  );
  const num = (v: number | null) => v ?? -1;
  return [...list].sort((a, b) => {
    switch (sort) {
      case "mem":
        return num(b.mem) - num(a.mem);
      case "disk":
        return num(b.disk) - num(a.disk);
      case "name":
        return a.name.localeCompare(b.name, undefined, { numeric: true });
      case "uptime":
        return num(b.uptime_seconds) - num(a.uptime_seconds);
      default:
        return num(b.cpu) - num(a.cpu);
    }
  });
}

function ServersBody({
  values,
  query,
  ds = "",
  range = globalDefaults.range,
}: {
  values: ServersFilters;
  query?: ServersQuery;
  ds?: string;
  range?: string;
}) {
  const data = query?.data;
  const loading = !query || query.isPending;
  const servers = React.useMemo(() => filterServers(data?.servers ?? [], values), [data, values]);
  const pending = usePendingServers(ds);
  const updatedAt = query?.dataUpdatedAt ?? 0;

  React.useEffect(() => {
    if (!data?.data_source) return;
    for (const [key, { since }] of pending) {
      if (updatedAt <= since) continue;
      const server = data.servers.find((n) => n.key === key);
      if (!server || server.managed_id) unmarkServer(ds, key);
    }
  }, [data, pending, updatedAt, ds]);

  const actions = React.useMemo<ServerActions | undefined>(
    () => (data?.data_source ? { ds, sourceName: data.data_source.name, pending } : undefined),
    [data, ds, pending],
  );

  const hrefFor = React.useCallback(
    (n: ServerDTO) =>
      `/${qs({ job: n.job, instance: n.instance, ds: ds || undefined, range: range === globalDefaults.range ? undefined : range })}`,
    [ds, range],
  );

  let content: React.ReactNode;
  if (loading) {
    content = <LoadingResults view={values.view} />;
  } else if (!data) {
    content = (
      <Panel>
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Panel>
    );
  } else if (!data.data_source) {
    content = (
      <Panel>
        <NoDataSourceState what="servers" />
      </Panel>
    );
  } else if (data.servers.length === 0) {
    content = (
      <Panel>
        <NoServersState source={data.data_source.name} targets={data.targets_total} />
      </Panel>
    );
  } else if (servers.length === 0) {
    content = <p className="py-16 text-center text-[13px] text-ink-3">No servers match your filters.</p>;
  } else {
    content =
      values.view === "grid" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {servers.map((n) => (
            <ServerCard key={n.key} server={n} href={hrefFor(n)} rangeLabel={range} actions={actions} />
          ))}
        </div>
      ) : (
        <ServerTable servers={servers} hrefFor={hrefFor} actions={actions} />
      );
  }

  const refreshFailed = query?.isError && data;

  return (
    <div className="flex flex-col gap-3 px-3 pt-1 pb-3 md:gap-4 md:px-4 md:pb-4">
      <SummaryStrip items={summaryItems(data, loading)} />
      {refreshFailed ? (
        <p className="truncate font-mono text-[11.5px] text-red" title={query.error?.message}>
          Refresh failed · showing data from the last successful update · {query.error?.message}
        </p>
      ) : null}
      {content}
    </div>
  );
}

function ServersFilterBarFromUrl() {
  const [values, setValues] = useQueryStates(serversSearchParams, filterOptions);
  const { query } = useServers();
  const list = query.data?.data_source ? query.data.servers : undefined;
  const counts = list
    ? {
        all: list.length,
        up: list.filter((n) => n.status === "up").length,
        down: list.filter((n) => n.status === "down").length,
      }
    : undefined;
  return (
    <ServersFilterBar
      values={values}
      onChange={setValues}
      counts={counts}
      updatedAt={query.dataUpdatedAt}
      fetching={query.isFetching}
    />
  );
}

function ServersBodyFromUrl() {
  const [values] = useQueryStates(serversSearchParams, filterOptions);
  const { query, ds, range } = useServers();
  return <ServersBody values={values} query={query} ds={ds} range={range} />;
}

export function ServersView() {
  return (
    <>
      <React.Suspense fallback={<ServersFilterBar values={serversDefaults} />}>
        <ServersFilterBarFromUrl />
      </React.Suspense>

      <React.Suspense fallback={<ServersBody values={serversDefaults} />}>
        <ServersBodyFromUrl />
      </React.Suspense>
    </>
  );
}
