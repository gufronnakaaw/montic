"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { ApiError, apiFetch } from "@/lib/api-client"
import type { ServerDTO } from "@/lib/mock/servers"
import { ConfirmDialog } from "@/components/data-sources/confirm-dialog"
import { errorMessage } from "@/components/data-sources/api"
import { markServer } from "./server-changes"

export function RemoveServerDialog({
  server,
  ds,
  open,
  onOpenChange,
}: {
  server: ServerDTO
  ds: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const qc = useQueryClient()
  const remove = useMutation({
    mutationFn: async () => {
      try {
        await apiFetch(`/api/managed-targets/${server.managed_id}`, { method: "DELETE" })
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404)) throw err
      }
    },
    onSuccess: async () => {
      await qc.cancelQueries({ queryKey: ["servers"] })
      markServer(ds, server.key, "removing")
      void qc.invalidateQueries({ queryKey: ["targets"] })
      void qc.invalidateQueries({ queryKey: ["servers"] })
      void qc.invalidateQueries({ queryKey: ["managed-targets"] })
      void qc.invalidateQueries({ queryKey: ["data-sources"] })
      toast.success(`${server.name} removed`, {
        description: "Prometheus drops it on its next http_sd refresh.",
      })
      onOpenChange(false)
    },
  })

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => {
        if (remove.isPending) return
        if (!o) remove.reset()
        onOpenChange(o)
      }}
      title={`Remove ${server.name}?`}
      description="montic stops monitoring this server. node_exporter keeps running on the host, and past data stays in Prometheus until its retention ends."
      confirmLabel="Remove server"
      destructive
      pending={remove.isPending}
      error={remove.isError ? errorMessage(remove.error) : null}
      onConfirm={() => remove.mutate()}
    />
  )
}
