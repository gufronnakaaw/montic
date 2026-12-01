import * as React from "react"
import { AlertTriangle, Inbox, type LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      <span className="grid size-10 place-items-center rounded-xl border border-line-2 bg-surface-2 text-ink-2">
        <Icon className="size-5" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="text-sm text-ink">{title}</p>
        {description ? <p className="text-[13px] leading-5 text-ink-3">{description}</p> : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

export function ErrorState({
  title = "Couldn't load data",
  message,
  action,
  className,
}: {
  title?: string
  message?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col items-center gap-3 px-6 py-12 text-center", className)}>
      <span className="grid size-10 place-items-center rounded-xl border border-red/25 bg-red/10 text-red">
        <AlertTriangle className="size-5" />
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <p className="text-sm text-ink">{title}</p>
        {message ? <p className="font-mono text-[12px] leading-5 break-words text-ink-3">{message}</p> : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-surface-3/70", className)} />
}

export function StateButton({
  children,
  onClick,
  className,
}: {
  children: React.ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-3",
        className,
      )}
    >
      {children}
    </button>
  )
}
