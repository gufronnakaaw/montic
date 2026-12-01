"use client"

import * as React from "react"
import { Activity, MoreHorizontal, Pencil, Star, Trash2 } from "lucide-react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { errorMessage, useInvalidateAfterDataSourceChange, type ConnectionResult, type DataSource } from "./api"
import { openDataSourceDialog } from "./store"

export function useDataSourceActions() {
  const invalidate = useInvalidateAfterDataSourceChange()

  const setDefault = useMutation({
    mutationFn: (ds: DataSource) =>
      apiFetch(`/api/data-sources/${ds.id}`, { method: "PATCH", body: JSON.stringify({ is_default: true }) }),
    onSuccess: (_r, ds) => {
      void invalidate({ everything: true })
      toast.success(`${ds.name} is now the default data source`)
    },
    onError: (err) => toast.error("Couldn't change the default", { description: errorMessage(err) }),
  })

  const test = useMutation({
    mutationFn: (ds: DataSource) =>
      apiFetch<ConnectionResult>("/api/data-sources/test", { method: "POST", body: JSON.stringify({ id: ds.id }) }),
    onSuccess: (r, ds) => {
      if (r.ok) {
        toast.success(`${ds.name}: connected`, {
          description: [
            r.version ? `v${r.version}` : null,
            r.series !== null ? `${r.series.toLocaleString("en-US")} up series` : null,
            `${r.latency_ms}ms`,
          ]
            .filter(Boolean)
            .join(" · "),
        })
      } else {
        toast.error(`${ds.name}: connection failed`, { description: r.error })
      }
    },
    onError: (err, ds) => toast.error(`${ds.name}: connection failed`, { description: errorMessage(err) }),
  })

  return { setDefault, test }
}

const itemCls =
  "h-8 cursor-pointer gap-2 rounded-md px-2 text-[13px] text-[#c9c9c9] focus:bg-surface-4 focus:text-ink [&_svg]:size-3.5 [&_svg]:text-ink-3"

export function DataSourceMenu({
  ds,
  touch,
  beforeOpen,
  className,
}: {
  ds: DataSource
  touch?: boolean
  beforeOpen?: () => void
  className?: string
}) {
  const { setDefault, test } = useDataSourceActions()
  const editable = ds.source === "db"
  const open = (kind: "edit" | "delete") => {
    beforeOpen?.()
    setTimeout(() => openDataSourceDialog({ kind, ds }), 0)
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`Actions for ${ds.name}`}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "grid shrink-0 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-4 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-surface-4 data-[state=open]:text-ink",
          touch ? "size-9" : "size-6",
          className,
        )}
      >
        <MoreHorizontal className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={4}
        collisionPadding={8}
        onClick={(e) => e.stopPropagation()}
        className="w-48 rounded-[10px] p-1"
      >
        {editable ? (
          <DropdownMenuItem className={itemCls} onSelect={() => open("edit")}>
            <Pencil /> Edit
          </DropdownMenuItem>
        ) : null}
        {editable && !ds.is_default ? (
          <DropdownMenuItem className={itemCls} onSelect={() => setDefault.mutate(ds)}>
            <Star /> Set as default
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem className={itemCls} onSelect={() => test.mutate(ds)}>
          <Activity /> Test connection
        </DropdownMenuItem>
        {editable ? (
          <>
            <DropdownMenuSeparator className="bg-line" />
            <DropdownMenuItem
              className={cn(itemCls, "text-red focus:bg-red/10 focus:text-red [&_svg]:text-red")}
              onSelect={() => open("delete")}
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </>
        ) : (
          <p className="px-2 py-1.5 text-[11.5px] leading-4 text-ink-4">Set via PROMETHEUS_URL; edit it in the environment.</p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
