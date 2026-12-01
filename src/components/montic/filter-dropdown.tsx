"use client"

import * as React from "react"
import { Check, ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type DropdownOption<T extends string = string> = {
  value: T
  label: string
  dot?: string
  hint?: string
  compactLabel?: string
}

type Breakpoint = "sm" | "md" | "lg"

const COMPACT: Record<Breakpoint, { compact: string; full: string; trigger: string }> = {
  sm: { compact: "sm:hidden", full: "max-sm:hidden", trigger: "max-sm:gap-1.5 max-sm:px-2.5" },
  md: { compact: "md:hidden", full: "max-md:hidden", trigger: "max-md:gap-1.5 max-md:px-2.5" },
  lg: { compact: "lg:hidden", full: "max-lg:hidden", trigger: "max-lg:gap-1.5 max-lg:px-2.5" },
}

type FilterDropdownProps<T extends string> = {
  label?: string
  options: DropdownOption<T>[]
  value?: T
  defaultValue?: T
  onValueChange?: (value: T) => void
  icon?: React.ReactNode
  mono?: boolean
  heading?: string
  align?: "start" | "center" | "end"
  size?: "sm" | "md"
  compactBelow?: Breakpoint
  className?: string
  menuClassName?: string
}

export function FilterDropdown<T extends string = string>({
  label,
  options,
  value: valueProp,
  defaultValue,
  onValueChange,
  icon,
  mono,
  heading,
  align = "start",
  size = "sm",
  compactBelow,
  className,
  menuClassName,
}: FilterDropdownProps<T>) {
  const compact = compactBelow ? COMPACT[compactBelow] : undefined
  const [inner, setInner] = React.useState(defaultValue ?? options[0]?.value)
  const value = valueProp ?? inner
  const selected = options.find((o) => o.value === value) ?? options[0]

  const change = (v: string) => {
    if (valueProp === undefined) setInner(v as T)
    onValueChange?.(v as T)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "group inline-flex shrink-0 items-center gap-2 rounded-lg border border-line-2 bg-surface pr-2 pl-2.5 text-ink transition-colors outline-none hover:border-white/12 hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-white/14 data-[state=open]:bg-surface-2",
          size === "sm" ? "h-7" : "h-8 rounded-[9px]",
          compact?.trigger,
          className,
        )}
      >
        {icon ? <span className="text-ink-2 [&_svg]:size-4">{icon}</span> : null}
        {label ? <span className={cn("font-mono text-[11.5px] text-ink-3", compact?.full)}>{label}</span> : null}
        {selected?.dot ? <span className={cn("size-1.5 rounded-full", selected.dot)} /> : null}
        <span
          className={cn("whitespace-nowrap", mono ? "font-mono text-xs" : "text-[13px]", compact?.full)}
        >
          {selected?.label}
        </span>
        {compact ? (
          <span className={cn("whitespace-nowrap", mono ? "font-mono text-xs" : "text-[13px]", compact.compact)}>
            {selected?.compactLabel ?? selected?.label}
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            "size-3.5 text-ink-3 transition-transform group-data-[state=open]:rotate-180",
            compact?.full,
          )}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        sideOffset={6}
        collisionPadding={8}
        className={cn(
          "w-auto max-w-[calc(100vw-16px)] min-w-(--radix-dropdown-menu-trigger-width) rounded-[10px] p-1",
          menuClassName,
        )}
      >
        {heading ? (
          <>
            <DropdownMenuLabel className="px-2 py-1.5 font-mono text-[10.5px] font-normal tracking-wide text-ink-4 uppercase">
              {heading}
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-line" />
          </>
        ) : null}
        <DropdownMenuRadioGroup value={value} onValueChange={change}>
          {options.map((o) => (
            <DropdownMenuRadioItem
              key={o.value}
              value={o.value}
              className="h-8 gap-2 rounded-md pr-2 pl-2 text-[13px] text-[#c9c9c9] focus:bg-surface-4 focus:text-ink data-[state=checked]:text-ink [&>span:first-child]:hidden"
            >
              {o.dot ? <span className={cn("size-1.5 rounded-full", o.dot)} /> : null}
              <span className={cn("flex-1", mono && "font-mono text-xs")}>{o.label}</span>
              {o.hint ? <span className="font-mono text-[11px] text-ink-4">{o.hint}</span> : null}
              <Check
                className={cn("size-3.5 text-ink", o.value === value ? "opacity-100" : "opacity-0")}
              />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
