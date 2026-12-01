"use client"

import Link from "next/link"
import { Database, RotateCw, ServerOff } from "lucide-react"

import { Panel } from "@/components/montic/panel"
import { EmptyState, ErrorState, Skeleton, StateButton } from "@/components/montic/states"
import { NoServersState } from "@/components/servers/live-status"
import { cn } from "@/lib/utils"
import { CpuModePanel, NetworkTrafficPanel } from "./panels"
import { MemoryBreakdownPanel } from "./memory-panel"
import { ScrapeTargetsPanel } from "./scrape-targets"
import { StatCards } from "./stat-cards"
import { useOverviewData, useOverviewParams, useOverviewVariables } from "./use-overview"

const linkButton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-3"

function Grid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex min-w-0 flex-col gap-3 px-3 pt-2 pb-3 md:px-4", className)}>{children}</div>
}

export function OverviewSkeleton() {
  return (
    <Grid>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Panel key={i} className="flex h-[146px] flex-col gap-3 p-3 sm:h-[139px] sm:px-[15px] sm:pt-4">
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-6 rounded-md sm:size-7" />
              <Skeleton className="h-3.5 w-20" />
            </div>
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-3 w-32 max-w-full" />
          </Panel>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]">
        <PanelSkeleton className="h-[322px] sm:h-[298px]" />
        <PanelSkeleton className="h-[298px]" />
      </div>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <PanelSkeleton className="h-[368px]" />
        <PanelSkeleton className="h-[368px]" />
      </div>
    </Grid>
  )
}

function PanelSkeleton({ className }: { className?: string }) {
  return (
    <Panel className={cn("flex flex-col gap-3 p-4", className)}>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3 w-64 max-w-full" />
      <Skeleton className="mt-2 min-h-0 flex-1" />
    </Panel>
  )
}

function StatePanel({ children }: { children: React.ReactNode }) {
  return (
    <Grid>
      <Panel className="flex min-h-[320px] items-center justify-center">{children}</Panel>
    </Grid>
  )
}

export function OverviewDashboard() {
  const { data, error, isPending, isPlaceholderData, refetch, isRefetching } = useOverviewData()
  const params = useOverviewParams()
  const variables = useOverviewVariables()

  if (isPending) return <OverviewSkeleton />

  if (error && !data) {
    return (
      <StatePanel>
        <ErrorState
          title="Couldn't reach Prometheus"
          message={error.message}
          action={
            <StateButton onClick={() => void refetch()}>
              <RotateCw className={cn("size-3.5", isRefetching && "animate-spin")} />
              Retry
            </StateButton>
          }
        />
      </StatePanel>
    )
  }

  if (!data) return <OverviewSkeleton />

  if (!data.data_source) {
    return (
      <StatePanel>
        <EmptyState
          icon={Database}
          title="No data source yet"
          description="Connect a Prometheus server to see CPU, memory, disk and network for your hosts."
          action={
            <Link href="?add=datasource" className={linkButton}>
              Add data source
            </Link>
          }
        />
      </StatePanel>
    )
  }

  if (!data.job) {
    return (
      <StatePanel>
        <NoServersState source={data.data_source.name} targets={data.targets.total} />
      </StatePanel>
    )
  }

  if (!data.instance_found) {
    const suggestion = variables.data?.servers.find(
      (s) => s.state === "up" && !(s.job === data.job && s.instance === data.instance),
    )
    return (
      <StatePanel>
        <EmptyState
          icon={ServerOff}
          title="Server not found"
          description={
            <>
              No node_exporter data for <span className="font-mono text-ink-2">{data.instance}</span> in job{" "}
              <span className="font-mono text-ink-2">{data.job}</span>. It may be down or removed. Pick another server
              above.
            </>
          }
          action={
            suggestion ? (
              <StateButton onClick={() => params.setServer(suggestion.job, suggestion.instance)}>
                Show {suggestion.name}
              </StateButton>
            ) : undefined
          }
        />
      </StatePanel>
    )
  }

  return (
    <Grid className={cn("transition-opacity", isPlaceholderData && "opacity-60")}>
      <StatCards stats={data.stats} />

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.95fr)_minmax(0,1fr)]">
        <CpuModePanel
          series={data.cpu_by_mode.series}
          query={data.cpu_by_mode.query}
          start={data.start}
          end={data.end}
        />
        <MemoryBreakdownPanel memory={data.memory} range={data.range} start={data.start} end={data.end} />
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <NetworkTrafficPanel network={data.network} start={data.start} end={data.end} />
        <ScrapeTargetsPanel targets={data.targets} />
      </div>
    </Grid>
  )
}
