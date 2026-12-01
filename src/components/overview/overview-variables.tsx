"use client"

import * as React from "react"
import { Popover } from "radix-ui"
import { Check, ChevronDown, ChevronLeft, ChevronRight, Server } from "lucide-react"

import type { OverviewServerOption } from "@/app/api/overview/types"
import { cn } from "@/lib/utils"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { useOverviewData, useOverviewParams, useOverviewVariables } from "./use-overview"

const DOT = { up: "bg-green", down: "bg-red", unknown: "bg-ink-4" } as const

const TRIGGER_CLS =
  "group inline-flex h-8 max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-[9px] border border-line-2 bg-surface pr-2 pl-2.5 text-left text-ink transition-colors outline-none hover:border-white/12 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-60 data-[state=open]:border-[#3a3a3a] data-[state=open]:bg-surface-2"

const POPOVER_CLS =
  "z-50 w-[min(400px,calc(100vw-16px))] overflow-hidden rounded-xl border border-[#323232] bg-[#1c1c1c] text-ink shadow-[0_18px_48px_rgba(0,0,0,0.7)] outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"

const GROUP_CLS =
  "p-1 [&_[cmdk-group-heading]]:flex [&_[cmdk-group-heading]]:justify-between [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:tracking-[0.04em] [&_[cmdk-group-heading]]:text-ink-4 [&_[cmdk-group-heading]]:uppercase"

const keyOf = (s: { job: string; instance: string }) => `${s.job}|${s.instance}`

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
}

function groupByJob(servers: OverviewServerOption[]) {
  const groups = new Map<string, OverviewServerOption[]>()
  for (const s of servers) groups.set(s.job, [...(groups.get(s.job) ?? []), s])
  return [...groups.entries()]
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <span className="text-ink-3">{children}</span>
}

function PickerMenu({
  servers,
  current,
  source,
  onPick,
}: {
  servers: OverviewServerOption[]
  current: string
  source: string | null
  onPick: (s: OverviewServerOption) => void
}) {
  return (
    <Command loop className="bg-transparent" defaultValue={current}>
      <div className="relative">
        <CommandInput placeholder="Search host, IP or job…" className="text-[13px]" />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-[11px] text-ink-4">
          {servers.length} {servers.length === 1 ? "server" : "servers"}
        </span>
      </div>
      <CommandList className="max-h-[min(56vh,380px)]">
        <CommandEmpty className="py-6 text-[12.5px] text-ink-3">No matching server.</CommandEmpty>
        {groupByJob(servers).map(([job, items]) => (
          <CommandGroup key={job} heading={job} className={GROUP_CLS}>
            {items.map((s) => {
              const active = keyOf(s) === current
              return (
                <CommandItem
                  key={keyOf(s)}
                  value={keyOf(s)}
                  keywords={[s.name, s.instance, s.job]}
                  onSelect={() => onPick(s)}
                  className={cn(
                    "h-8.5 gap-2.5 rounded-[7px] pr-2 pl-2.5 data-[selected=true]:bg-white/8",
                    active && "bg-white/6",
                  )}
                >
                  <span className={cn("size-1.5 shrink-0 rounded-full", DOT[s.state])} />
                  <span className={cn("min-w-0 flex-1 truncate text-[13px]", active ? "text-ink" : "text-[#c9c9c9]")}>
                    {s.name}
                  </span>
                  {s.state === "down" ? <span className="font-mono text-[11px] text-red">down</span> : null}
                  <span className="max-w-[45%] truncate font-mono text-[11.5px] text-ink-4">{s.instance}</span>
                  <Check className={cn("size-3.5 shrink-0 text-ink", active ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              )
            })}
          </CommandGroup>
        ))}
      </CommandList>
      <div className="flex h-8.5 items-center gap-3.5 border-t border-line bg-[#181818] px-3 font-mono text-[10.5px] text-ink-4">
        <span>
          <Kbd>↑↓</Kbd> navigate
        </span>
        <span>
          <Kbd>↵</Kbd> open
        </span>
        <span className="max-sm:hidden">
          <Kbd>[ ]</Kbd> prev/next
        </span>
        {source ? <span className="ml-auto truncate">from {source}</span> : null}
      </div>
    </Command>
  )
}

function TriggerLabel({ server, fallback }: { server: OverviewServerOption | null; fallback?: string }) {
  return (
    <>
      <Server className="size-3.5 shrink-0 text-ink-2" />
      {server ? <span className={cn("size-1.5 shrink-0 rounded-full", DOT[server.state])} /> : null}
      <span className="truncate text-[13px] font-medium">{server?.name ?? fallback ?? "Server"}</span>
      {server && server.instance !== server.name ? (
        <span className="truncate font-mono text-[11.5px] text-ink-4 max-sm:hidden">{server.instance}</span>
      ) : null}
      <ChevronDown className="size-3.5 shrink-0 text-ink-3 transition-transform group-data-[state=open]:rotate-180" />
    </>
  )
}

const STEP_CLS =
  "grid h-full w-7.5 cursor-pointer place-items-center text-ink-3 transition-colors outline-none hover:bg-surface-2 hover:text-ink focus-visible:bg-surface-2 focus-visible:text-ink disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"

function Stepper({ index, total, onStep }: { index: number; total: number; onStep?: (d: 1 | -1) => void }) {
  const disabled = !onStep || total < 2
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-8 items-center overflow-hidden rounded-[9px] border border-line-2 bg-surface">
        <button type="button" aria-label="Previous server" disabled={disabled} onClick={() => onStep?.(-1)} className={STEP_CLS}>
          <ChevronLeft className="size-3.5" />
        </button>
        <span className="h-4 w-px bg-line-2" />
        <button type="button" aria-label="Next server" disabled={disabled} onClick={() => onStep?.(1)} className={STEP_CLS}>
          <ChevronRight className="size-3.5" />
        </button>
      </div>
      {total ? (
        <span className="font-mono text-[11.5px] whitespace-nowrap text-ink-4 max-sm:hidden">
          {index + 1} / {total}
        </span>
      ) : null}
    </div>
  )
}

export function OverviewVariables() {
  const params = useOverviewParams()
  const vars = useOverviewVariables()
  const overview = useOverviewData()
  const [open, setOpen] = React.useState(false)

  const servers = React.useMemo(() => vars.data?.servers ?? [], [vars.data])
  const job = params.job || overview.data?.job || vars.data?.job || ""
  const instance = params.instance || overview.data?.instance || vars.data?.instance || ""
  const current = keyOf({ job, instance })
  const index = servers.findIndex((s) => keyOf(s) === current)
  const selected =
    index >= 0
      ? servers[index]
      : instance
        ? { job, instance, name: overview.data?.nodename || instance, state: "unknown" as const }
        : null

  const pick = React.useCallback(
    (s: OverviewServerOption) => {
      setOpen(false)
      if (keyOf(s) !== current) void params.setServer(s.job, s.instance)
    },
    [current, params],
  )

  const step = React.useCallback(
    (d: 1 | -1) => {
      if (servers.length < 2) return
      const from = index < 0 ? (d === 1 ? -1 : 0) : index
      pick(servers[(from + d + servers.length) % servers.length])
    },
    [index, pick, servers],
  )

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      if (document.querySelector("[role=dialog]")) return
      if (e.key === "/") {
        e.preventDefault()
        setOpen(true)
      } else if (e.key === "[" || e.key === "]") {
        e.preventDefault()
        step(e.key === "]" ? 1 : -1)
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [step])

  if (vars.isPending) return <OverviewVariablesFallback />

  if (!servers.length) {
    return (
      <>
        <button type="button" disabled className={TRIGGER_CLS}>
          <TriggerLabel server={null} fallback="No servers" />
        </button>
        <Stepper index={0} total={0} />
      </>
    )
  }

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label={selected ? `Server: ${selected.name}. Change server` : "Choose server"}
          title="Change server ( / )"
          className={TRIGGER_CLS}
        >
          <TriggerLabel server={selected} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={6} collisionPadding={8} className={POPOVER_CLS}>
            <PickerMenu
              servers={servers}
              current={current}
              source={vars.data?.data_source?.name ?? null}
              onPick={pick}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Stepper index={Math.max(index, 0)} total={servers.length} onStep={step} />
    </>
  )
}

export function OverviewVariablesFallback() {
  return (
    <>
      <span className={cn(TRIGGER_CLS, "w-52 cursor-default")}>
        <Server className="size-3.5 shrink-0 text-ink-3" />
        <span className="h-3 w-24 animate-pulse rounded bg-surface-3" />
      </span>
      <Stepper index={0} total={0} />
    </>
  )
}
