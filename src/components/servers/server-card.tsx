import * as React from "react";
import Link from "next/link";
import { Server } from "lucide-react";

import { Skeleton } from "@/components/montic/states";
import { ServerMenuFor, ServerStatus, type ServerActions } from "./server-menu";
import { cn } from "@/lib/utils";
import { formatAgo } from "@/lib/mock/targets";
import {
  formatBytes,
  formatMbps,
  formatUptime,
  portOf,
  type ServerDTO,
} from "@/lib/mock/servers";

export function shortError(err: string | null): string {
  if (!err) return "scrape failing";
  const parts = err.split(": ");
  return parts[parts.length - 1] || err;
}

const FILL = { pink: "bg-pink", blue: "bg-blue", violet: "bg-violet" } as const;

export function usageTone(v: number, base: keyof typeof FILL) {
  if (v > 85) return { bar: "bg-red", text: "text-red" };
  if (v > 70) return { bar: "bg-yellow", text: "text-yellow" };
  return { bar: FILL[base], text: "text-ink" };
}

function MetricRow({
  label,
  value,
  base,
  title,
}: {
  label: string;
  value: number | null;
  base: keyof typeof FILL;
  title?: string;
}) {
  const t = value === null ? null : usageTone(value, base);
  return (
    <div title={title}>
      <div className="flex items-center justify-between text-[13px] leading-4.5">
        <span className="text-[#c9c9c9]">{label}</span>
        <span
          className={cn("font-mono text-[12.5px]", t ? t.text : "text-ink-4")}
        >
          {value === null ? "–" : `${value.toFixed(1)}%`}
        </span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-4">
        {t && value !== null ? (
          <div
            className={cn("h-full rounded-full", t.bar)}
            style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}

export function Sparkline({ data, id }: { data: number[]; id: string }) {
  const W = 340;
  const H = 48;
  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const span = Math.max(max - min, 8);
  const pts = data.map(
    (v, i) =>
      [
        (i / (data.length - 1)) * W,
        H - 6 - ((v - min) / span) * (H - 14),
      ] as const,
  );
  let line = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    line += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const area = `${line} L${W},${H} L0,${H} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="block h-12 w-full"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--montic-pink)" stopOpacity="0.3" />
          <stop offset="1" stopColor="var(--montic-pink)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        stroke="var(--montic-pink)"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
      />
      <line
        x1="0"
        y1={H - 0.5}
        x2={W}
        y2={H - 0.5}
        stroke="#2a2a2a"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Stat({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-mono text-[10.5px] tracking-[0.04em] text-ink-3 uppercase">
        {label}
      </span>
      <span className={cn("font-mono text-[13.5px] text-ink", className)}>
        {children}
      </span>
    </div>
  );
}

function usedOf(used: number | null, total: number | null, suffix = "") {
  if (used === null || total === null) return undefined;
  return `${formatBytes(used)} of ${formatBytes(total)}${suffix}`;
}

export function ServerCard({
  server,
  href,
  rangeLabel,
  actions,
}: {
  server: ServerDTO;
  href: string;
  rangeLabel: string;
  actions?: ServerActions;
}) {
  const sparkId = React.useId().replace(/:/g, "");
  const down = server.status === "down";
  const loadHigh = (server.load1 ?? 0) > 3;
  const hasHistory = server.cpu_history.length > 1;
  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-surface",
        down ? "border-red/30" : "border-line",
      )}
    >
      <div className="flex items-center gap-2 px-4 pt-4">
        <Link
          href={href}
          title={`Open ${server.instance} in Overview`}
          className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3"
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg border border-line-2 bg-surface-2 transition-colors group-hover:border-[#3a3a3a]",
              down ? "text-ink-4" : "text-ink-2",
            )}
          >
            <Server className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] leading-5 font-medium text-ink underline-offset-4 group-hover:underline">
              {server.name}
            </h3>
            <p className="truncate font-mono text-xs text-ink-3">
              {server.host !== server.name ? (
                <>
                  {server.host} <span className="px-0.5">&middot;</span>{" "}
                </>
              ) : null}
              {server.os}
            </p>
          </div>
          <ServerStatus server={server} actions={actions} down={down} />
        </Link>
        <ServerMenuFor server={server} actions={actions} className="-mr-1.5" />
      </div>

      <div className="mt-4 flex flex-col gap-3 px-4">
        <MetricRow label="CPU" value={server.cpu} base="pink" />
        <MetricRow
          label="Memory"
          value={server.mem}
          base="blue"
          title={usedOf(server.mem_used_bytes, server.mem_total_bytes)}
        />
        <MetricRow
          label="Disk"
          value={server.disk}
          base="violet"
          title={usedOf(
            server.disk_used_bytes,
            server.disk_total_bytes,
            server.disk_mount ? ` on ${server.disk_mount}` : "",
          )}
        />
      </div>

      <div className="mt-5 flex items-center justify-between px-4 font-mono text-[11.5px] text-ink-4">
        <span>cpu &middot; last {rangeLabel}</span>
        <span>
          {down || server.cpu_peak === null
            ? "no data"
            : `peak ${Math.round(server.cpu_peak)}%`}
        </span>
      </div>

      <div className="mt-3 h-14 px-4">
        {down || !hasHistory ? (
          <div className="flex h-full flex-col items-center justify-between">
            <p
              className={cn(
                "max-w-full truncate font-mono text-xs",
                down ? "text-red" : "text-ink-4",
              )}
              title={down ? (server.error ?? undefined) : undefined}
            >
              {down
                ? `scrape failing · ${shortError(server.error)}`
                : "no cpu samples in range"}
            </p>
            <div className="mb-3 w-full border-t border-dashed border-[#2a2a2a]" />
          </div>
        ) : (
          <div className="pt-2">
            <Sparkline data={server.cpu_history} id={`spark-${sparkId}`} />
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t sm:grid-cols-3 sm:gap-2 border-line px-4 py-3.5">
        <Stat label="Uptime" className={down ? "text-ink-3" : undefined}>
          {formatUptime(server.uptime_seconds)}
        </Stat>
        <Stat
          label="Load 1m"
          className={down ? "text-ink-3" : loadHigh ? "text-yellow" : undefined}
        >
          {server.load1 === null ? "—" : server.load1.toFixed(2)}
        </Stat>
        {down ? (
          <Stat label="Last seen" className="text-red">
            {server.last_seen ? formatAgo(server.last_seen) : "> 1d ago"}
          </Stat>
        ) : (
          <Stat label="Network" className="text-[12px] sm:text-[13.5px] sm:whitespace-nowrap">
            &darr;{formatMbps(server.rx_mbps)} &uarr;{formatMbps(server.tx_mbps)} Mb/s
          </Stat>
        )}
      </div>

      <ExporterStrip server={server} />
    </article>
  );
}

const EXPORTER_DOT = { up: "bg-green", down: "bg-red", unknown: "bg-ink-4" } as const;
const MAX_CHIPS = 3;

function ExporterStrip({ server }: { server: ServerDTO }) {
  const own = { job: server.job, instance: server.instance, state: server.status };
  const all = [own, ...server.exporters];
  const shown = all.slice(0, MAX_CHIPS);
  const rest = all.length - shown.length;
  return (
    <div className="flex min-h-11 items-center gap-1.5 border-t border-line px-4 py-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {shown.map((e) => {
          const port = portOf(e.instance);
          return (
            <span
              key={`${e.job}|${e.instance}`}
              title={`${e.job} · ${e.instance} · ${e.state}`}
              className="inline-flex h-6 max-w-full items-center gap-1.5 rounded-md border border-line-2 bg-surface-2 px-2 font-mono text-[11px] text-ink-2"
            >
              <span className={cn("size-1.5 shrink-0 rounded-full", EXPORTER_DOT[e.state])} />
              <span className="truncate">
                {e.job}
                {port ? <span className="text-ink-4"> :{port}</span> : null}
              </span>
            </span>
          );
        })}
        {rest > 0 ? <span className="font-mono text-[11px] text-ink-4">+{rest}</span> : null}
      </div>
      <Link
        href={`/targets?q=${encodeURIComponent(server.host)}`}
        className="shrink-0 text-[12px] whitespace-nowrap text-ink-3 transition-colors hover:text-ink"
      >
        {all.length} {all.length === 1 ? "target" : "targets"} →
      </Link>
    </div>
  );
}

export function ServerCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center gap-3 px-4 pt-4">
        <Skeleton className="size-8 shrink-0 rounded-lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-44 max-w-full" />
        </div>
        <Skeleton className="h-4.5 w-8 rounded-[5px]" />
      </div>
      <div className="mt-4 flex flex-col gap-3 px-4">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className="flex h-4.5 items-center justify-between">
              <Skeleton className="h-3.5 w-14" />
              <Skeleton className="h-3.5 w-10" />
            </div>
            <Skeleton className="mt-1.5 h-1 w-full rounded-full" />
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between px-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-14" />
      </div>
      <div className="mt-3 h-14 px-4 pt-2">
        <Skeleton className="h-12 w-full" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line px-4 py-3.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <Skeleton className="h-2.5 w-12" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
      <div className="flex h-11 items-center gap-1.5 border-t border-line px-4">
        <Skeleton className="h-6 w-24 rounded-md" />
        <Skeleton className="h-6 w-28 rounded-md" />
        <Skeleton className="ml-auto h-3.5 w-16" />
      </div>
    </div>
  );
}
