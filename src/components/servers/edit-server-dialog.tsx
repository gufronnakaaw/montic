"use client"

import * as React from "react"
import { Loader2, X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import type { ServerDTO } from "@/lib/mock/servers"
import type { ManagedTargetDTO } from "@/lib/server/targets"
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/montic/states"
import { errorMessage } from "@/components/data-sources/api"
import { Btn, Notice } from "./add-server/add-server-dialog"
import { INTERVALS, StepDetails } from "./add-server/step-details"
import { activeLabels, endpoint, isValid, validate, type FieldErrors, type ServerForm } from "./add-server/validation"
import { markServer } from "./server-changes"

const SHOW = { name: true, host: true, port: true, labels: true }

function splitAddress(address: string) {
  const m = /^(\[[^\]]+\]|[^:/\s[\]]+):(\d{1,5})$/.exec(address)
  return m ? { host: m[1], port: m[2] } : { host: address, port: "" }
}

function formFromTarget(t: ManagedTargetDTO): ServerForm {
  return {
    name: t.display_name ?? "",
    scheme: t.scheme,
    ...splitAddress(t.address),
    source: t.data_source_id,
    interval: t.scrape_interval ?? "",
    labels: Object.entries(t.labels).map(([key, value]) => ({ id: crypto.randomUUID(), key, value })),
  }
}

const labelsSig = (f: ServerForm) => JSON.stringify(activeLabels(f).map((l) => [l.key.trim(), l.value.trim()]))

function diff(initial: ServerForm, form: ServerForm, address: string) {
  const patch: Record<string, unknown> = {}
  const next = endpoint(form)
  if ((form.host !== initial.host || form.port !== initial.port) && next !== address) patch.address = next
  if (form.scheme !== initial.scheme) patch.scheme = form.scheme
  if (form.name !== initial.name) patch.display_name = form.name.trim()
  if (form.interval !== initial.interval) patch.scrape_interval = form.interval || null
  if (labelsSig(form) !== labelsSig(initial)) {
    patch.labels = Object.fromEntries(activeLabels(form).map((l) => [l.key.trim(), l.value.trim()]))
  }
  return patch
}

function untouchedErrors(initial: ServerForm, form: ServerForm): FieldErrors {
  const e = validate(form)
  if (form.name === initial.name) delete e.name
  if (form.host === initial.host) delete e.host
  if (form.port === initial.port) delete e.port
  if (labelsSig(form) === labelsSig(initial)) delete e.labels
  return e
}

function EditForm({
  server,
  ds,
  sourceName,
  onClose,
  onPending,
}: {
  server: ServerDTO
  ds: string
  sourceName: string | null
  onClose: () => void
  onPending: (pending: boolean) => void
}) {
  const qc = useQueryClient()
  const id = server.managed_id as string
  const nameRef = React.useRef<HTMLInputElement>(null)
  const [edited, setEdited] = React.useState<ServerForm | null>(null)

  const query = useQuery({
    queryKey: ["managed-targets", id],
    queryFn: () => apiFetch<{ target: ManagedTargetDTO }>(`/api/managed-targets/${id}`),
    staleTime: Infinity,
    gcTime: 0,
    retry: 0,
  })
  const target = query.data?.target
  const initial = React.useMemo(() => (target ? formFromTarget(target) : null), [target])
  const form = edited ?? initial

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch<{ target: ManagedTargetDTO }>(`/api/managed-targets/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: async (_r, body) => {
      const moved = "address" in body
      await qc.cancelQueries({ queryKey: ["servers"] })
      if (moved) markServer(ds, server.key, "updating")
      void qc.invalidateQueries({ queryKey: ["targets"] })
      void qc.invalidateQueries({ queryKey: ["servers"] })
      void qc.invalidateQueries({ queryKey: ["managed-targets"] })
      void qc.invalidateQueries({ queryKey: ["data-sources"] })
      toast.success(`${typeof body.display_name === "string" && body.display_name ? body.display_name : server.name} updated`, {
        description: moved
          ? "Prometheus picks up the new address through http_sd; its charts start empty."
          : "Prometheus applies the change on its next http_sd refresh.",
      })
      onClose()
    },
  })

  React.useEffect(() => onPending(save.isPending), [save.isPending, onPending])
  const ready = Boolean(form)
  React.useEffect(() => {
    if (ready) nameRef.current?.focus()
  }, [ready])

  const errors = initial && form ? untouchedErrors(initial, form) : {}
  const patch = initial && form && target ? diff(initial, form, target.address) : {}
  const dirty = Object.keys(patch).length > 0
  const canSave = Boolean(form) && isValid(errors) && dirty && !save.isPending
  const moved = "address" in patch && !errors.host && !errors.port

  const submit = () => {
    if (canSave) save.mutate(patch)
  }

  const intervals = React.useMemo(() => {
    const own = initial?.interval
    if (own === undefined || INTERVALS.some((o) => o.value === own)) return INTERVALS
    return [{ value: own, label: own || "not set" }, ...INTERVALS]
  }, [initial])

  return (
    <>
      <div className="shrink-0 px-5 pt-5 pr-12">
        <DialogTitle className="text-[16px] leading-tight font-medium text-ink">Edit server</DialogTitle>
        <DialogDescription className="mt-1.5 truncate text-[13px] text-ink-3">
          Change how Prometheus scrapes {server.name}.
        </DialogDescription>
      </div>

      <div
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
            e.preventDefault()
            submit()
          }
        }}
      >
        {query.isError ? (
          <Notice tone="error">
            <p className="text-ink">Couldn&apos;t load this server</p>
            <p className="mt-1 break-words">{errorMessage(query.error)}</p>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="mt-2 cursor-pointer text-ink underline underline-offset-2"
            >
              Try again
            </button>
          </Notice>
        ) : !form ? (
          <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading server">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <div className="grid grid-cols-2 gap-4">
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </div>
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <fieldset disabled={save.isPending} className="flex min-w-0 flex-col gap-4">
            <StepDetails
              form={form}
              errors={errors}
              show={SHOW}
              nameRef={nameRef}
              onChange={(p) => {
                if (save.isError) save.reset()
                setEdited({ ...form, ...p })
              }}
              onBlur={() => {}}
              sources={[{ value: form.source, label: sourceName ?? form.source }]}
              sourceReadOnly
              intervals={intervals}
              endpointNotice={
                moved ? (
                  <Notice tone="warn">
                    <p>
                      Prometheus treats a new address as a new server, so its charts start empty. The current entry
                      stays listed as updating until Prometheus drops it.
                    </p>
                  </Notice>
                ) : null
              }
            />
          </fieldset>
        )}
      </div>

      {save.isError ? (
        <div className="shrink-0 px-5 pb-3">
          <Notice tone="error">
            <p className="break-words">{errorMessage(save.error)}</p>
          </Notice>
        </div>
      ) : null}

      <div className="flex shrink-0 items-center gap-2 border-t border-line bg-surface px-5 py-3">
        <Btn variant="ghost" onClick={onClose} disabled={save.isPending} className="-ml-2">
          Cancel
        </Btn>
        <Btn variant="primary" onClick={submit} disabled={!canSave} className="ml-auto">
          {save.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Save changes
        </Btn>
      </div>

      <DialogPrimitive.Close
        aria-label="Close"
        disabled={save.isPending}
        className="absolute top-3.5 right-3.5 grid size-8 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
      >
        <X className="size-4" />
      </DialogPrimitive.Close>
    </>
  )
}

export function EditServerDialog({
  server,
  ds,
  sourceName,
  open,
  onOpenChange,
}: {
  server: ServerDTO
  ds: string
  sourceName: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [pending, setPending] = React.useState(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!pending) onOpenChange(o)
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            if (pending) e.preventDefault()
          }}
          onInteractOutside={(e) => {
            if (pending) e.preventDefault()
          }}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-full max-w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border montic-elevated text-ink outline-none sm:max-w-[640px]",
            "max-h-[calc(100dvh-3rem)] max-md:top-auto max-md:bottom-0 max-md:max-h-[92dvh] max-md:translate-y-0 max-md:rounded-b-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          <EditForm
            server={server}
            ds={ds}
            sourceName={sourceName}
            onClose={() => onOpenChange(false)}
            onPending={setPending}
          />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
