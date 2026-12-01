import * as React from "react"

import { cn } from "@/lib/utils"

export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("relative overflow-hidden rounded-xl border border-line bg-surface", className)}
      {...props}
    />
  )
}

export function PanelHeader({
  title,
  query,
  actions,
  className,
}: {
  title: React.ReactNode
  query?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 pt-3.5", className)}>
      <div className="min-w-0 flex-1 basis-32">
        <h2 className="text-sm leading-5 font-medium text-ink">{title}</h2>
        {query ? <p className="mt-1 truncate font-mono text-[11px] text-ink-4">{query}</p> : null}
      </div>
      {actions ? <div className="flex max-w-full shrink-0 flex-wrap items-center gap-1">{actions}</div> : null}
    </header>
  )
}

export function LegendSwatch({ className }: { className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-[2px]", className)} />
}

export type SummaryItem = {
  label: string
  value: React.ReactNode
  suffix?: React.ReactNode
  valueClass?: string
}

export function SummaryStrip({ items, className }: { items: SummaryItem[]; className?: string }) {
  return (
    <Panel className={cn("montic-summary-grid grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6", className)}>
      {items.map((it, i) => (
        <div
          key={it.label}
          className={cn(
            "relative flex flex-col gap-1 px-4 py-3 max-sm:min-w-0 sm:gap-1.5 sm:px-5 sm:py-4",
            i > 0 &&
              "xl:before:absolute xl:before:top-4 xl:before:bottom-4 xl:before:left-0 xl:before:w-px xl:before:bg-line",
          )}
        >
          <span className="font-mono text-[10.5px] tracking-[0.04em] text-ink-3 uppercase">{it.label}</span>
          <span className="flex items-baseline gap-2 max-sm:min-w-0 max-sm:flex-wrap max-sm:gap-x-1.5 max-sm:gap-y-0">
            <span className={cn("text-[19px] leading-6 text-[#f2f2f2] sm:text-[22px] sm:leading-7", it.valueClass)}>
              {it.value}
            </span>
            {it.suffix ? <span className="text-xs text-ink-3 sm:text-[13px]">{it.suffix}</span> : null}
          </span>
        </div>
      ))}
    </Panel>
  )
}

export function FilterBar({
  children,
  right,
  className,
}: {
  children: React.ReactNode
  right?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "scrollbar-none flex items-center gap-2 overflow-x-auto overscroll-x-contain px-4 py-2.5 max-md:*:shrink-0 md:flex-wrap md:overflow-x-visible",
        className,
      )}
    >
      {children}
      <div className="ml-auto hidden items-center gap-3 sm:flex">
        {right ?? <span className="font-mono text-[11.5px] text-ink-3">Updated 2s ago</span>}
      </div>
    </div>
  )
}
