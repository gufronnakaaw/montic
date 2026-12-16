import Link from "next/link";
import { Server } from "lucide-react";

import { Panel } from "@/components/montic/panel";
import { Skeleton } from "@/components/montic/states";
import { cn } from "@/lib/utils";
import { formatUptime, type ServerDTO } from "@/lib/mock/servers";
import { usageTone } from "./server-card";
import { ServerMenuFor, ServerStatus, type ServerActions } from "./server-menu";

function Pct({
  v,
  base,
}: {
  v: number | null;
  base: "pink" | "blue" | "violet";
}) {
  if (v === null) return <span className="text-ink-4">{"–"}</span>;
  return <span className={usageTone(v, base).text}>{v.toFixed(1)}%</span>;
}

const TH =
  "px-4 py-2.5 text-left font-mono text-[10.5px] font-normal tracking-[0.04em] text-ink-3 uppercase";

function MiniStat({ label, v, base }: { label: string; v: number | null; base: "pink" | "blue" | "violet" }) {
  const t = v === null ? null : usageTone(v, base)
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between font-mono text-[11.5px]">
        <span className="text-ink-3">{label}</span>
        <span className={t ? t.text : "text-ink-4"}>{v === null ? "–" : `${v.toFixed(0)}%`}</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-4">
        {t && v !== null ? (
          <div className={cn("h-full rounded-full", t.bar)} style={{ width: `${Math.min(100, Math.max(0, v))}%` }} />
        ) : null}
      </div>
    </div>
  )
}

type HrefFor = (n: ServerDTO) => string

const serverMeta = (n: ServerDTO) => (n.host !== n.name ? `${n.host} · ${n.os}` : n.os)

function TargetsLink({ n }: { n: ServerDTO }) {
  const count = n.exporters.length + 1
  return (
    <Link
      href={`/targets?q=${encodeURIComponent(n.host)}`}
      title={[`${n.job} · ${n.instance}`, ...n.exporters.map((e) => `${e.job} · ${e.instance}`)].join("\n")}
      className="font-mono text-[12px] whitespace-nowrap text-ink-2 transition-colors hover:text-ink"
    >
      {count} →
    </Link>
  )
}

function ServerRowMobile({ n, href, actions }: { n: ServerDTO; href: string; actions?: ServerActions }) {
  const down = n.status === "down"
  return (
    <div className={cn("rounded-xl border bg-surface p-3", down ? "border-red/30" : "border-line")}>
      <div className="flex items-center gap-2">
        <Link href={href} className="group flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-md border border-line-2 bg-surface-2",
              down ? "text-ink-4" : "text-ink-2",
            )}
          >
            <Server className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-ink underline-offset-4 group-hover:underline">{n.name}</div>
            <div className="truncate font-mono text-[11.5px] text-ink-3">
              {serverMeta(n)}
            </div>
          </div>
          <ServerStatus server={n} actions={actions} down={down} />
        </Link>
        <ServerMenuFor server={n} actions={actions} touch className="-my-1 -mr-1.5" />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <MiniStat label="CPU" v={n.cpu} base="pink" />
        <MiniStat label="MEM" v={n.mem} base="blue" />
        <MiniStat label="DSK" v={n.disk} base="violet" />
      </div>
      <div className="mt-3 flex items-center justify-between font-mono text-[11.5px] text-ink-3">
        <span>
          up <span className="text-ink">{formatUptime(n.uptime_seconds)}</span>
        </span>
        <span>
          load{" "}
          <span className={(n.load1 ?? 0) > 3 ? "text-yellow" : "text-ink"}>
            {n.load1 === null ? "—" : n.load1.toFixed(2)}
          </span>
        </span>
        <span>
          targets <TargetsLink n={n} />
        </span>
      </div>
    </div>
  )
}

export function ServerTable({
  servers,
  hrefFor,
  actions,
}: {
  servers: ServerDTO[]
  hrefFor: HrefFor
  actions?: ServerActions
}) {
  return (
    <>
      <div className="flex flex-col gap-3 md:hidden">
        {servers.map((n) => (
          <ServerRowMobile key={n.key} n={n} href={hrefFor(n)} actions={actions} />
        ))}
      </div>
      <TableDesktop servers={servers} hrefFor={hrefFor} actions={actions} />
    </>
  )
}

function TableDesktop({
  servers,
  hrefFor,
  actions,
}: {
  servers: ServerDTO[]
  hrefFor: HrefFor
  actions?: ServerActions
}) {
  const withMenu = Boolean(actions) && servers.some((n) => n.managed_id)
  return (
    <Panel className="hidden overflow-x-auto md:block">
      <table className="w-full min-w-180 border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-line">
            <th className={TH}>Server</th>
            <th className={TH}>Status</th>
            <th className={TH}>CPU</th>
            <th className={TH}>Memory</th>
            <th className={TH}>Disk</th>
            <th className={TH}>Uptime</th>
            <th className={TH}>Load 1m</th>
            <th className={cn(TH, "text-right")}>Targets</th>
            {withMenu ? (
              <th className={cn(TH, "w-12 pl-0")}>
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {servers.map((n) => {
            const down = n.status === "down";
            return (
              <tr key={n.key} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <Link href={hrefFor(n)} className="group flex cursor-pointer items-center gap-3">
                    <span
                      className={cn(
                        "grid size-7 place-items-center rounded-md border border-line-2 bg-surface-2",
                        down ? "text-ink-4" : "text-ink-2",
                      )}
                    >
                      <Server className="size-3.5" />
                    </span>
                    <div>
                      <div className="font-medium text-ink underline-offset-4 group-hover:underline">{n.name}</div>
                      <div className="font-mono text-[11.5px] text-ink-3">
                        {serverMeta(n)}
                      </div>
                    </div>
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <ServerStatus server={n} actions={actions} down={down} />
                </td>
                <td className="px-4 py-3 font-mono text-[12.5px]">
                  <Pct v={n.cpu} base="pink" />
                </td>
                <td className="px-4 py-3 font-mono text-[12.5px]">
                  <Pct v={n.mem} base="blue" />
                </td>
                <td className="px-4 py-3 font-mono text-[12.5px]">
                  <Pct v={n.disk} base="violet" />
                </td>
                <td className="px-4 py-3 font-mono text-[12.5px] text-ink">
                  {formatUptime(n.uptime_seconds)}
                </td>
                <td
                  className={cn(
                    "px-4 py-3 font-mono text-[12.5px]",
                    (n.load1 ?? 0) > 3 ? "text-yellow" : "text-ink",
                  )}
                >
                  {n.load1 === null ? "—" : n.load1.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right">
                  <TargetsLink n={n} />
                </td>
                {withMenu ? (
                  <td className="py-3 pr-3 pl-0 text-right">
                    <ServerMenuFor server={n} actions={actions} />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}

export function ServerTableSkeleton({ rows = 4 }: { rows?: number }) {
  const list = Array.from({ length: rows }, (_, i) => i)
  return (
    <>
      <div className="flex flex-col gap-3 md:hidden">
        {list.map((i) => (
          <div key={i} className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-3">
              <Skeleton className="size-7 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40 max-w-full" />
              </div>
              <Skeleton className="h-4.5 w-8" />
            </div>
            <Skeleton className="mt-3 h-6 w-full" />
            <Skeleton className="mt-3 h-3.5 w-full" />
          </div>
        ))}
      </div>
      <Panel className="hidden md:block">
        <div className="h-9.5 border-b border-line" />
        {list.map((i) => (
          <div key={i} className="flex h-15.5 items-center gap-3 border-b border-line px-4 last:border-0">
            <Skeleton className="size-7" />
            <div className="flex w-48 flex-col gap-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-40" />
            </div>
            <Skeleton className="ml-auto h-4 w-3/5" />
          </div>
        ))}
      </Panel>
    </>
  )
}
