"use client"

import * as React from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { useAddDialog } from "@/hooks/use-add-dialog"
import { setSelectedDataSource, useSelectedDataSource } from "@/hooks/use-data-source-selection"
import { addDataSourceSearchParams } from "@/lib/search-params"
import { errorMessage, useInvalidateAfterDataSourceChange, type DataSource } from "./api"
import { ConfirmDialog } from "./confirm-dialog"
import { DataSourceDialog } from "./data-source-dialog"
import { closeDataSourceDialog, registerAddDataSourceOpener, useDataSourceDialog } from "./store"

function useLast<T>(value: T | null): T | null {
  const [last, setLast] = React.useState(value)
  if (value !== null && value !== last) setLast(value)
  return value ?? last
}

export function DataSourceDialogs() {
  const [addOpen, setAddOpen] = useAddDialog(addDataSourceSearchParams, "datasource")
  const state = useDataSourceDialog()
  const editing = useLast(state?.kind === "edit" ? state.ds : null)
  const deleting = useLast(state?.kind === "delete" ? state.ds : null)
  const selected = useSelectedDataSource()
  const invalidate = useInvalidateAfterDataSourceChange()

  React.useEffect(() => {
    registerAddDataSourceOpener(() => setAddOpen(true))
    return () => registerAddDataSourceOpener(null)
  }, [setAddOpen])

  const remove = useMutation({
    mutationFn: (ds: DataSource) =>
      apiFetch<{ promoted_default: string | null }>(`/api/data-sources/${ds.id}`, { method: "DELETE" }),
    onSuccess: (res, ds) => {
      if (selected === ds.id) setSelectedDataSource("")
      void invalidate({ everything: true })
      toast.success(`${ds.name} deleted`, {
        description: res.promoted_default ? `${res.promoted_default} is now the default.` : undefined,
      })
      closeDataSourceDialog()
    },
  })

  return (
    <>
      <DataSourceDialog
        open={addOpen || state?.kind === "edit"}
        editing={addOpen ? null : editing}
        onOpenChange={(open) => {
          if (open) return
          if (addOpen) setAddOpen(false)
          else closeDataSourceDialog()
        }}
      />
      <ConfirmDialog
        open={state?.kind === "delete"}
        onOpenChange={(open) => {
          if (!open) {
            closeDataSourceDialog()
            remove.reset()
          }
        }}
        title={`Delete ${deleting?.name ?? "data source"}?`}
        description={
          <>
            <p>montic stops reading from this server. Prometheus itself is not changed.</p>
            {deleting && deleting.managed_targets > 0 ? (
              <p className="mt-2 text-yellow">
                {deleting.managed_targets} managed target{deleting.managed_targets === 1 ? "" : "s"} added through montic
                will be removed too, and Prometheus drops them on its next http_sd refresh.
              </p>
            ) : null}
            {deleting?.is_default ? <p className="mt-2">Another data source becomes the default.</p> : null}
          </>
        }
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
    </>
  )
}
