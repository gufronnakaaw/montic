"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQueryStates } from "nuqs"
import { Popover } from "radix-ui"
import { Bell, Check, ChevronsUpDown, Database, Plus, Settings } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { filterOptions, overviewSearchParams } from "@/lib/search-params"
import { setSelectedDataSource, useDataSourceSelection } from "@/hooks/use-data-source-selection"
import { Skeleton } from "@/components/montic/states"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useDataSourceHealth, useDataSources, type DataSource } from "./api"
import { openAddDataSource } from "./store"

const SEARCH_FROM = 6

function useSources() {
  const query = useDataSources()
  const selected = useDataSourceSelection()
  const list = query.data?.data_sources ?? []
  const prometheus = list.filter((d) => d.kind === "prometheus")
  const alertmanagers = list.filter((d) => d.kind === "alertmanager")
  const active =
    prometheus.find((d) => d.id === selected) ?? prometheus.find((d) => d.is_default) ?? prometheus[0] ?? null
  return {
    query,
    active,
    prometheus,
    alertmanagers,
    canAdd: query.data?.database_configured ?? false,
  }
}

function useHealthText(ds: DataSource | null) {
  const health = useDataSourceHealth(ds?.id ?? "", Boolean(ds))
  if (!ds || health.isPending) return { tone: "pending" as const, text: "checking…" }
  if (health.isError || !health.data?.ok) return { tone: "down" as const, text: "unreachable" }
  return { tone: "up" as const, text: `${health.data.latency_ms}ms` }
}

const DOT = { pending: "animate-pulse bg-ink-4", up: "bg-green", down: "bg-red" } as const

function HealthLine({ ds, prefix }: { ds: DataSource; prefix?: string }) {
  const health = useHealthText(ds)
  return (
    <span className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] leading-4 text-ink-3">
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT[health.tone])} />
      <span className={cn("truncate", health.tone === "down" && "text-red")}>
        {[prefix, health.text, ds.source === "env" ? "env" : null].filter(Boolean).join(" · ")}
      </span>
    </span>
  )
}

function SwitcherMenu({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [, setOverviewVars] = useQueryStates(overviewSearchParams, filterOptions)
  const { active, prometheus, alertmanagers, canAdd } = useSources()
  const searchable = prometheus.length + alertmanagers.length >= SEARCH_FROM

  const choose = (ds: DataSource) => {
    onClose()
    if (ds.id === active?.id) return
    setSelectedDataSource(ds.is_default ? "" : ds.id)
    void setOverviewVars({ job: null, instance: null })
    toast.success(`Now reading from ${ds.name}`)
  }

  return (
    <Command loop className="bg-transparent">
      <div className="border-b border-line px-3 pt-2.5 pb-2">
        <p className="text-[12.5px] font-medium text-ink">Data source</p>
        <p className="mt-0.5 text-[11.5px] leading-4 text-ink-3">Every page reads metrics from the one you pick.</p>
      </div>
      {searchable ? <CommandInput placeholder="Find data source…" className="text-[13px]" /> : null}
      <CommandList className="max-h-[min(60vh,420px)]">
        <CommandEmpty className="py-5 text-[12.5px] text-ink-3">No matching data source.</CommandEmpty>
        {prometheus.length ? (
          <CommandGroup heading="Prometheus" className="p-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-1.5 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:tracking-[0.04em] [&_[cmdk-group-heading]]:text-ink-4 [&_[cmdk-group-heading]]:uppercase">
            {prometheus.map((ds) => {
              const current = ds.id === active?.id
              return (
                <CommandItem
                  key={ds.id}
                  value={`${ds.name} ${ds.url}`}
                  onSelect={() => choose(ds)}
                  title={ds.url}
                  className={cn("gap-2.5 rounded-[7px] px-2 py-1.5 data-[selected=true]:bg-white/8", current && "bg-white/6")}
                >
                  <Database className="size-4 text-[#d4d4d4]" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("truncate text-[13px] leading-5", current ? "text-ink" : "text-[#c9c9c9]")}>
                      {ds.name}
                    </span>
                    <HealthLine ds={ds} prefix={ds.is_default ? "default" : undefined} />
                  </span>
                  {current ? <Check className="size-3.5 text-ink" aria-label="In use" /> : null}
                </CommandItem>
              )
            })}
          </CommandGroup>
        ) : null}

        {alertmanagers.length ? (
          <div className="p-1 pt-0">
            <p className="px-2 pt-1.5 pb-1 font-mono text-[10.5px] tracking-[0.04em] text-ink-4 uppercase">Alertmanager</p>
            {alertmanagers.map((ds) => (
              <div key={ds.id} title={ds.url} className="flex items-center gap-2.5 rounded-[7px] px-2 py-1.5">
                <Bell className="size-4 shrink-0 text-yellow" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] leading-5 text-[#c9c9c9]">{ds.name}</span>
                  <HealthLine ds={ds} prefix="feeds Alerts" />
                </span>
              </div>
            ))}
          </div>
        ) : null}

        <CommandSeparator className="mx-0 bg-line" />
        <CommandGroup className="p-1">
          {canAdd ? (
            <CommandItem
              value="__add"
              onSelect={() => {
                onClose()
                setTimeout(openAddDataSource, 0)
              }}
              className="gap-2.5 rounded-[7px] px-2 py-1.5 text-[13px] text-[#c9c9c9] data-[selected=true]:bg-white/8 [&_svg]:text-ink-2"
            >
              <Plus className="size-3.5" /> Add data source
            </CommandItem>
          ) : null}
          <CommandItem
            value="__manage"
            onSelect={() => {
              onClose()
              router.push("/settings/data-sources")
            }}
            className="gap-2.5 rounded-[7px] px-2 py-1.5 text-[13px] text-[#c9c9c9] data-[selected=true]:bg-white/8 [&_svg]:text-ink-2"
          >
            <Settings className="size-3.5" /> Manage data sources
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

const POPOVER_CLS =
  "z-50 w-72 overflow-hidden rounded-xl border border-[#323232] bg-[#1c1c1c] text-ink shadow-[0_18px_48px_rgba(0,0,0,0.7)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"

function ActiveCard({ ds, open }: { ds: DataSource; open: boolean }) {
  return (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#222]">
        <Database className="size-4 text-ink" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[13px] leading-5 font-medium text-ink">{ds.name}</span>
        <HealthLine ds={ds} prefix="Prometheus" />
      </span>
      <ChevronsUpDown className={cn("size-3.5 shrink-0 text-ink-3 transition-colors", open && "text-ink")} />
    </>
  )
}

const CARD_CLS =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] border border-line-2 bg-[#171717] p-2.5 text-left transition-colors outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-[#3a3a3a] data-[state=open]:bg-[#1c1c1c]"

export function SourceSwitcher({ touch }: { touch?: boolean }) {
  const [open, setOpen] = React.useState(false)
  const { query, active, canAdd } = useSources()

  if (query.isPending) {
    return (
      <div className="flex items-center gap-2.5 rounded-[10px] border border-line-2 p-2.5" aria-busy="true">
        <Skeleton className="size-8 rounded-lg" />
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-2 w-16" />
        </div>
      </div>
    )
  }

  if (query.isError) {
    return (
      <button type="button" onClick={() => query.refetch()} className={CARD_CLS}>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-red/10">
          <Database className="size-4 text-red" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] leading-5 text-ink">Couldn&apos;t load sources</span>
          <span className="font-mono text-[11px] text-ink-3">tap to retry</span>
        </span>
      </button>
    )
  }

  if (!active) {
    return (
      <button
        type="button"
        onClick={canAdd ? openAddDataSource : undefined}
        disabled={!canAdd}
        className={cn(CARD_CLS, "border-dashed disabled:cursor-default")}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#222]">
          <Plus className="size-4 text-ink-2" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13px] leading-5 text-ink">{canAdd ? "Add a data source" : "No data source"}</span>
          <span className="truncate font-mono text-[11px] text-ink-3">
            {canAdd ? "connect Prometheus" : "set PROMETHEUS_URL"}
          </span>
        </span>
      </button>
    )
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`Data source: ${active.name}. Change data source`} className={cn(CARD_CLS, touch && "p-3")}>
        <ActiveCard ds={active} open={open} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side={touch ? "bottom" : "right"}
          align="start"
          sideOffset={touch ? 6 : 14}
          collisionPadding={8}
          className={cn(POPOVER_CLS, touch && "w-(--radix-popover-trigger-width)")}
        >
          <SwitcherMenu onClose={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export function SourceSwitcherIcon() {
  const [open, setOpen] = React.useState(false)
  const { active } = useSources()
  const health = useHealthText(active)

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Popover.Trigger
            aria-label={active ? `Data source: ${active.name}. Change data source` : "Data source"}
            className="relative grid size-9 cursor-pointer place-items-center rounded-[10px] border border-line-2 bg-[#171717] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-[#3a3a3a]"
          >
            <Database className="size-4" />
            {active ? (
              <span
                className={cn(
                  "absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-sidebar",
                  DOT[health.tone],
                )}
              />
            ) : null}
          </Popover.Trigger>
        </TooltipTrigger>
        {open ? null : (
          <TooltipContent side="right" sideOffset={8}>
            {active ? `${active.name} · ${health.text}` : "No data source"}
          </TooltipContent>
        )}
      </Tooltip>
      <Popover.Portal>
        <Popover.Content side="right" align="start" sideOffset={14} collisionPadding={8} className={POPOVER_CLS}>
          <SwitcherMenu onClose={() => setOpen(false)} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
