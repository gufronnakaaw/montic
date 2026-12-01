import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { StatusChip, StatusDot } from "@/components/montic/controls"
import { Panel, PanelHeader } from "@/components/montic/panel"
import { cn } from "@/lib/utils"
import type { OverviewTargets } from "@/app/api/overview/types"
import { PanelMenu } from "./panel-menu"

const TARGETS_QUERY = 'up{job=~".+"}'

const COLS = "grid grid-cols-[minmax(0,1.75fr)_minmax(0,0.85fr)_64px_minmax(0,0.8fr)_minmax(64px,0.6fr)] items-center px-4"

function ago(sec: number | null) {
  if (sec === null) return "never"
  if (sec < 60) return `${sec}s ago`
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  return `${Math.floor(sec / 3600)}h ago`
}

export function ScrapeTargetsPanel({
  targets: { items: targets, up, down, total, prometheus_version: prometheusVersion, scrape_interval: scrapeInterval },
}: {
  targets: OverviewTargets
}) {
  return (
    <Panel className="flex flex-col md:h-[368px]">
      <PanelHeader
        title="Scrape targets"
        actions={
          <div className="-my-1 -mr-1.5 flex items-center gap-1.5">
            <StatusChip tone="up" className="h-5 rounded-md px-2.5 text-xs">
              {up} up
            </StatusChip>
            <StatusChip tone="down" className="h-5 rounded-md px-2.5 text-xs">
              {down} down
            </StatusChip>
            <PanelMenu query={TARGETS_QUERY} className="ml-1.5" />
          </div>
        }
      />

      <div
        className={cn(
          COLS,
          "mt-0.5 hidden h-7 shrink-0 border-y border-line bg-[#111] font-mono text-[10.5px] tracking-[0.04em] text-ink-3 uppercase md:grid",
        )}
      >
        <span>Endpoint</span>
        <span>Job</span>
        <span>State</span>
        <span className="whitespace-nowrap">Last scrape</span>
        <span className="text-right">Duration</span>
      </div>

      <ul className="mt-3 shrink-0 border-t border-line md:mt-0 md:border-t-0">
        {targets.map((t) => {
          const tone = t.health === "up" ? "up" : t.health === "slow" ? "slow" : "down"
          const durationClass = tone === "up" ? "text-[#dcdcdc]" : tone === "slow" ? "text-yellow" : "text-red"
          return (
            <li key={`${t.job}/${t.endpoint}`} title={t.error ?? undefined} className="border-b border-[#1d1d1d] last:border-b-0 md:h-10">
              <Link
                href="/targets"
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.025] md:hidden"
              >
                <StatusDot tone={tone} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[13px] leading-5 text-[#e6e6e6]">{t.endpoint}</span>
                  <span className="block truncate text-[12px] leading-4 text-ink-3">
                    {t.job} · {ago(t.last_scrape_sec)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <StatusChip tone={tone}>{t.health}</StatusChip>
                  <span className={cn("w-12 text-right text-[13px] tabular-nums", durationClass)}>
                    {t.duration_ms}ms
                  </span>
                </span>
              </Link>
              <Link
                href="/targets"
                className={cn(COLS, "hidden h-full text-[13.5px] transition-colors hover:bg-white/[0.025] md:grid")}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <StatusDot tone={tone} />
                  <span className="truncate font-mono text-[13px] text-[#e6e6e6]">{t.endpoint}</span>
                </span>
                <span className="truncate text-ink-2">{t.job}</span>
                <span>
                  <StatusChip tone={tone}>{t.health}</StatusChip>
                </span>
                <span className="truncate text-ink-2">{ago(t.last_scrape_sec)}</span>
                <span className={cn("text-right tabular-nums", durationClass)}>
                  {t.duration_ms}ms
                </span>
              </Link>
            </li>
          )
        })}
      </ul>

      <footer className="mt-auto flex min-h-[43px] items-center justify-between gap-4 border-t border-line px-4">
        <Link
          href="/targets"
          className="group inline-flex items-center gap-3 text-[13.5px] whitespace-nowrap text-ink-2 transition-colors hover:text-ink"
        >
          View all {total} targets
          <ArrowRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
        </Link>
        <span className="hidden truncate font-mono text-[11px] text-ink-4 sm:block">
          {[
            prometheusVersion ? `prometheus ${prometheusVersion}` : null,
            scrapeInterval ? `scrape every ${scrapeInterval}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </footer>
    </Panel>
  )
}
