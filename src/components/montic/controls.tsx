"use client"

import * as React from "react"
import { Search } from "lucide-react"

import { cn } from "@/lib/utils"

export type SegmentItem<T extends string = string> = { value: T; label: string; dot?: string }

export function Segmented<T extends string = string>({
  items,
  value: valueProp,
  defaultValue,
  onValueChange,
  className,
}: {
  items: SegmentItem<T>[]
  value?: T
  defaultValue?: T
  onValueChange?: (v: T) => void
  className?: string
}) {
  const [inner, setInner] = React.useState(defaultValue ?? items[0]?.value)
  const value = valueProp ?? inner
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-0.5 rounded-lg border border-line-2 bg-surface p-0.5",
        className,
      )}
    >
      {items.map((it) => {
        const active = it.value === value
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (valueProp === undefined) setInner(it.value)
              onValueChange?.(it.value)
            }}
            className={cn(
              "inline-flex h-5.5 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] transition-colors",
              active ? "bg-surface-4 text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            {it.dot ? <span className={cn("size-1.5 rounded-full", it.dot)} /> : null}
            {it.label}
          </button>
        )
      })}
    </div>
  )
}

export function SearchInput({
  placeholder,
  className,
  value,
  onChange,
}: {
  placeholder: string
  className?: string
  value?: string
  onChange?: (v: string) => void
}) {
  return (
    <label
      data-page-search=""
      className={cn(
        "flex h-7 shrink-0 cursor-text items-center gap-2 rounded-lg border border-line-2 bg-surface pr-1.5 pl-2 transition-colors focus-within:border-[#3a3a3a] hover:border-white/12",
        className,
      )}
    >
      <Search className="size-4 shrink-0 text-ink-3" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-4"
      />
      <kbd className="grid h-4 min-w-4.5 place-items-center rounded border border-[#2a2a2a] bg-[#1e1e1e] px-1 font-mono text-[10.5px] text-[#7a7a7a]">
        /
      </kbd>
    </label>
  )
}

export type StatusTone = "up" | "slow" | "warn" | "down" | "neutral"

const CHIP: Record<StatusTone, string> = {
  up: "bg-green/12 text-green-2",
  slow: "bg-yellow/12 text-yellow",
  warn: "bg-yellow/12 text-yellow",
  down: "bg-red/12 text-red",
  neutral: "bg-surface-3 text-[#7a7a7a]",
}

const DOT: Record<StatusTone, string> = {
  up: "bg-green",
  slow: "bg-yellow",
  warn: "bg-yellow",
  down: "bg-red",
  neutral: "bg-ink-3",
}

export function StatusChip({
  tone,
  children,
  className,
}: {
  tone: StatusTone
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex h-4.5 items-center justify-center rounded-[5px] px-2 font-mono text-[11px] leading-none",
        CHIP[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusDot({ tone, className }: { tone: StatusTone; className?: string }) {
  return <span className={cn("inline-block size-1.5 shrink-0 rounded-full", DOT[tone], className)} />
}

export function GhostIconButton({
  label,
  children,
  className,
  onClick,
}: {
  label: string
  children: React.ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "grid size-7 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink [&_svg]:size-4",
        className,
      )}
    >
      {children}
    </button>
  )
}
