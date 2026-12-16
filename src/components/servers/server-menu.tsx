"use client"

import * as React from "react"
import { Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { StatusChip } from "@/components/montic/controls"
import { cn } from "@/lib/utils"
import type { ServerDTO } from "@/lib/mock/servers"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EditServerDialog } from "./edit-server-dialog"
import { RemoveServerDialog } from "./remove-server-dialog"
import type { PendingServer, ServerChange } from "./server-changes"

export type ServerActions = {
  ds: string
  sourceName: string | null
  pending: ReadonlyMap<string, PendingServer>
}

export function PendingChip({ change }: { change: ServerChange }) {
  return (
    <StatusChip tone="neutral" className="shrink-0 gap-1 whitespace-nowrap">
      <span role="status" className="inline-flex items-center gap-1">
        <Loader2 className="size-3 animate-spin" />
        {change === "removing" ? "Removing…" : "Updating…"}
      </span>
    </StatusChip>
  )
}

export function ServerStatus({
  server,
  actions,
  down,
}: {
  server: ServerDTO
  actions?: ServerActions
  down: boolean
}) {
  const change = actions?.pending.get(server.key)?.change
  return change ? <PendingChip change={change} /> : <StatusChip tone={down ? "down" : "up"}>{server.status}</StatusChip>
}

export function ServerMenuFor({
  server,
  actions,
  touch,
  className,
}: {
  server: ServerDTO
  actions?: ServerActions
  touch?: boolean
  className?: string
}) {
  if (!actions || !server.managed_id || actions.pending.has(server.key)) return null
  return (
    <ServerMenu server={server} ds={actions.ds} sourceName={actions.sourceName} touch={touch} className={className} />
  )
}

const itemCls =
  "h-8 cursor-pointer gap-2 rounded-md px-2 text-[13px] text-[#c9c9c9] focus:bg-surface-4 focus:text-ink [&_svg]:size-3.5 [&_svg]:text-ink-3"

export function ServerMenu({
  server,
  ds,
  sourceName,
  touch,
  className,
}: {
  server: ServerDTO
  ds: string
  sourceName: string | null
  touch?: boolean
  className?: string
}) {
  const [dialog, setDialog] = React.useState<"edit" | "remove" | null>(null)
  React.useLayoutEffect(() => () => setDialog(null), [])

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={`Actions for ${server.name}`}
          className={cn(
            "grid shrink-0 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-4 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-surface-4 data-[state=open]:text-ink",
            touch ? "size-9" : "size-7",
            className,
          )}
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={4} collisionPadding={8} className="w-40 rounded-[10px] p-1">
          <DropdownMenuItem className={itemCls} onSelect={() => setDialog("edit")}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator className="bg-line" />
          <DropdownMenuItem
            className={cn(itemCls, "text-red focus:bg-red/10 focus:text-red [&_svg]:text-red")}
            onSelect={() => setDialog("remove")}
          >
            <Trash2 /> Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <EditServerDialog
        server={server}
        ds={ds}
        sourceName={sourceName}
        open={dialog === "edit"}
        onOpenChange={(o) => setDialog(o ? "edit" : null)}
      />
      <RemoveServerDialog
        server={server}
        ds={ds}
        open={dialog === "remove"}
        onOpenChange={(o) => setDialog(o ? "remove" : null)}
      />
    </>
  )
}
