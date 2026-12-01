import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { Star } from "lucide-react"

import { cn } from "@/lib/utils"
import { MobileSidebar, SidebarToggle } from "./sidebar"
import { TimeControls, TimeControlsFallback } from "./time-controls"

export function Topbar({
  title,
  icon: Icon,
  starred,
  actions,
}: {
  title: string
  icon: LucideIcon
  starred?: boolean
  actions?: React.ReactNode
}) {
  return (
    <div className="sticky top-0 z-20 flex h-13 shrink-0 items-center gap-1.5 border-b border-[#1c1c1c] bg-canvas/90 px-3 backdrop-blur sm:px-4">
      <MobileSidebar className="-ml-1" />
      <SidebarToggle />
      <div className="flex h-8 min-w-0 items-center gap-2.5 rounded-[9px] border border-line-2 bg-surface-2 pr-2.5 pl-1.5 md:ml-1">
        <span className="grid size-5 shrink-0 place-items-center rounded-[5px] bg-linear-135 from-[#fafafa] to-[#a1a1a1] text-[#0e0e0e]">
          <Icon className="size-3.5" strokeWidth={2.2} />
        </span>
        <span className="truncate text-[13.5px] text-[#e6e6e6]">{title}</span>
        {starred ? (
          <button type="button" aria-label="Unstar" className="ml-6 hidden shrink-0 text-yellow sm:inline-flex">
            <Star className="size-4 fill-yellow" />
          </button>
        ) : null}
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        <span className="mr-1 flex items-center gap-2 font-mono text-xs text-green sm:mr-3">
          <span className="relative grid size-3 place-items-center" aria-hidden="true">
            <span className="absolute inset-0 animate-ping rounded-full bg-green/30 [animation-duration:2s]" />
            <span className="size-1.5 rounded-full bg-green" />
          </span>
          <span className="max-sm:sr-only">Live</span>
        </span>
        <React.Suspense fallback={<TimeControlsFallback />}>
          <TimeControls />
        </React.Suspense>
        {actions ? <div className="montic-topbar-actions flex items-center gap-2">{actions}</div> : null}
      </div>
    </div>
  )
}

const ICON_ONLY: Record<"sm" | "md" | "lg", { button: string; label: string }> = {
  sm: { button: "max-sm:size-9 max-sm:justify-center max-sm:px-0", label: "max-sm:sr-only" },
  md: { button: "max-md:size-9 max-md:justify-center max-md:px-0", label: "max-md:sr-only" },
  lg: { button: "max-lg:size-9 max-lg:justify-center max-lg:px-0", label: "max-lg:sr-only" },
}

export function PrimaryButton({
  children,
  icon: Icon,
  iconOnlyBelow,
  ariaLabel,
  className,
  onClick,
}: {
  children: React.ReactNode
  icon?: LucideIcon
  iconOnlyBelow?: "sm" | "md" | "lg"
  ariaLabel?: string
  className?: string
  onClick?: () => void
}) {
  const iconOnly = Icon && iconOnlyBelow ? ICON_ONLY[iconOnlyBelow] : undefined
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel ?? (typeof children === "string" ? children : undefined)}
      data-icon-collapsible={Icon ? "" : undefined}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[9px] bg-[#ededed] px-3 text-[13px] font-medium text-[#111] transition-colors hover:bg-white active:translate-y-px",
        iconOnly?.button,
        className,
      )}
    >
      {Icon ? <Icon className="size-4 shrink-0" strokeWidth={2.2} /> : null}
      <span data-label="" className={iconOnly?.label}>
        {children}
      </span>
    </button>
  )
}
