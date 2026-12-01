"use client"

import * as React from "react"
import { AlertTriangle, CheckCircle2, Loader2, X, XCircle } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Segmented } from "@/components/montic/controls"
import { FieldError, FieldLabel, inputCls, switchCls } from "@/components/targets/add-target/primitives"
import {
  errorMessage,
  useDataSources,
  useInvalidateAfterDataSourceChange,
  type AuthType,
  type ConnectionResult,
  type DataSource,
  type DataSourceKind,
} from "./api"

type Form = {
  name: string
  kind: DataSourceKind
  url: string
  auth_type: AuthType
  username: string
  secret: string
  is_default: boolean
}

const blank: Form = {
  name: "",
  kind: "prometheus",
  url: "",
  auth_type: "none",
  username: "",
  secret: "",
  is_default: false,
}

function fromDs(ds: DataSource): Form {
  return {
    name: ds.name,
    kind: ds.kind,
    url: ds.url,
    auth_type: ds.auth_type,
    username: ds.username ?? "",
    secret: "",
    is_default: ds.is_default,
  }
}

function urlError(v: string): string | null {
  const t = v.trim()
  if (!t) return "URL is required."
  try {
    const u = new URL(t)
    if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) throw new Error()
    return null
  } catch {
    return "Enter an http(s) URL, e.g. https://prometheus.example.com"
  }
}

function nameError(v: string, taken: string[]): string | null {
  const t = v.trim()
  if (!t) return "Name is required."
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._ -]*$/.test(t)) return "Use letters, digits, spaces, dots, dashes or underscores."
  if (taken.includes(t.toLowerCase())) return "Another data source already uses this name."
  return null
}

export function TestResultBox({ result, testing }: { result: ConnectionResult | null; testing: boolean }) {
  if (!testing && !result) return null
  return (
    <div
      aria-live="polite"
      className={cn(
        "rounded-lg border p-3 text-[12.5px]",
        testing && "border-line-2 bg-surface-2",
        result?.ok && !testing && "border-green/30 bg-green/6",
        result && !result.ok && !testing && "border-red/30 bg-red/6",
      )}
    >
      {testing ? (
        <span className="flex items-center gap-2 text-ink-2">
          <Loader2 className="size-3.5 animate-spin" /> Testing connection…
        </span>
      ) : result?.ok ? (
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-px size-4 shrink-0 text-green" />
          <div className="min-w-0">
            <p className="text-ink">Connected</p>
            <p className="mt-0.5 font-mono text-[11.5px] text-ink-2">
              {result.version ? `v${result.version}` : "version unknown"}
              {result.series !== null ? ` · ${result.series.toLocaleString("en-US")} up series` : ""} ·{" "}
              {result.latency_ms}ms
            </p>
          </div>
        </div>
      ) : result ? (
        <div className="flex items-start gap-2">
          <XCircle className="mt-px size-4 shrink-0 text-red" />
          <div className="min-w-0">
            <p className="text-ink">Connection failed</p>
            <p className="mt-0.5 font-mono text-[11.5px] break-words text-ink-2">{result.error}</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function DataSourceForm({ editing, onClose }: { editing: DataSource | null; onClose: () => void }) {
  const { data } = useDataSources()
  const invalidate = useInvalidateAfterDataSourceChange()
  const dbSources = (data?.data_sources ?? []).filter((d) => d.source === "db")
  const dbConfigured = data?.database_configured ?? true
  const isFirst = !editing && data !== undefined && dbSources.length === 0

  const [form, setForm] = React.useState<Form>(() => (editing ? fromDs(editing) : blank))
  const [submitted, setSubmitted] = React.useState(false)
  const [touched, setTouched] = React.useState({ name: false, url: false })
  const [result, setResult] = React.useState<ConnectionResult | null>(null)
  const nameRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    const t = setTimeout(() => nameRef.current?.focus(), 30)
    return () => clearTimeout(t)
  }, [])

  const taken = dbSources.filter((d) => d.id !== editing?.id).map((d) => d.name.toLowerCase())
  const errors = { name: nameError(form.name, taken), url: urlError(form.url) }
  const keepSecret = Boolean(editing?.has_secret && editing.auth_type === form.auth_type)
  const secretMissing = form.auth_type !== "none" && !form.secret && !keepSecret
  const userMissing = form.auth_type === "basic" && !form.username.trim()
  const valid = !errors.name && !errors.url && !secretMissing && !userMissing

  const patch = (p: Partial<Form>) => {
    setForm((f) => ({ ...f, ...p }))
    if ("url" in p || "auth_type" in p || "username" in p || "secret" in p || "kind" in p) setResult(null)
  }

  const payload = () => ({
    name: form.name.trim(),
    kind: form.kind,
    url: form.url.trim(),
    auth_type: form.auth_type,
    username: form.auth_type === "basic" ? form.username.trim() : null,
    ...(form.secret ? { secret: form.secret } : {}),
  })

  const test = useMutation({
    mutationFn: () =>
      apiFetch<ConnectionResult>("/api/data-sources/test", {
        method: "POST",
        body: JSON.stringify({ ...payload(), existing_id: editing?.id ?? null }),
      }),
    onMutate: () => setResult(null),
    onSuccess: setResult,
    onError: (err) => setResult({ ok: false, error: errorMessage(err), latency_ms: 0 }),
  })

  const save = useMutation({
    mutationFn: () =>
      editing
        ? apiFetch<{ data_source: DataSource }>(`/api/data-sources/${editing.id}`, {
            method: "PATCH",
            body: JSON.stringify({ ...payload(), ...(form.is_default && !editing.is_default ? { is_default: true } : {}) }),
          })
        : apiFetch<{ data_source: DataSource }>("/api/data-sources", {
            method: "POST",
            body: JSON.stringify({ ...payload(), is_default: form.is_default || isFirst }),
          }),
    onSuccess: (res) => {
      const becameDefault = Boolean(res.data_source?.is_default && !editing?.is_default)
      void invalidate({ everything: becameDefault || Boolean(editing) })
      toast.success(editing ? `${form.name.trim()} updated` : `${form.name.trim()} added`, {
        description: becameDefault ? "Now the default data source." : undefined,
      })
      onClose()
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (!valid || !dbConfigured) return
    save.mutate()
  }

  const showName = submitted || touched.name
  const showUrl = submitted || touched.url

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pt-5 pr-12">
        <DialogTitle className="text-[16px] leading-tight font-medium text-ink">
          {editing ? "Edit data source" : "Add data source"}
        </DialogTitle>
        <DialogDescription className="mt-1.5 text-[13px] text-ink-3">
          {editing
            ? "Change how montic connects to this server."
            : "Connect a Prometheus or Alertmanager server that montic reads from."}
        </DialogDescription>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {!dbConfigured ? (
          <div className="flex gap-2.5 rounded-lg border border-yellow/25 bg-yellow/8 p-3 text-[12.5px] text-ink-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-yellow" />
            <p>
              No database is configured, so data sources can&apos;t be saved. Set{" "}
              <span className="font-mono text-ink">DATABASE_URL</span> (see .env.example), or point montic at one server
              with <span className="font-mono text-ink">PROMETHEUS_URL</span>. You can still test a connection.
            </p>
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="ds-name">Name</FieldLabel>
          <Input
            id="ds-name"
            ref={nameRef}
            value={form.name}
            onChange={(e) => patch({ name: e.target.value })}
            onBlur={() => form.name && setTouched((t) => ({ ...t, name: true }))}
            placeholder="prometheus-prod"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={showName && !!errors.name}
            aria-describedby={showName && errors.name ? "ds-name-err" : undefined}
            className={cn(inputCls, showName && errors.name && "border-red/60")}
          />
          <FieldError id="ds-name-err">{showName ? errors.name : null}</FieldError>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12.5px] font-medium text-ink">Type</span>
          <Segmented
            items={[
              { value: "prometheus", label: "Prometheus" },
              { value: "alertmanager", label: "Alertmanager" },
            ]}
            value={form.kind}
            onValueChange={(kind) => patch({ kind: kind as DataSourceKind })}
          />
        </div>

        <div>
          <FieldLabel htmlFor="ds-url" hint="Server root, without /api/v1">
            URL
          </FieldLabel>
          <Input
            id="ds-url"
            value={form.url}
            onChange={(e) => patch({ url: e.target.value })}
            onBlur={() => form.url && setTouched((t) => ({ ...t, url: true }))}
            placeholder={form.kind === "alertmanager" ? "http://alertmanager:9093" : "http://prometheus:9090"}
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={showUrl && !!errors.url}
            aria-describedby={showUrl && errors.url ? "ds-url-err" : undefined}
            className={cn(inputCls, "font-mono", showUrl && errors.url && "border-red/60")}
          />
          <FieldError id="ds-url-err">{showUrl ? errors.url : null}</FieldError>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ink">Authentication</span>
            <Segmented
              items={[
                { value: "none", label: "None" },
                { value: "basic", label: "Basic" },
                { value: "bearer", label: "Bearer" },
              ]}
              value={form.auth_type}
              onValueChange={(auth_type) => patch({ auth_type: auth_type as AuthType, secret: "" })}
            />
          </div>
          {form.auth_type === "basic" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ds-user">Username</FieldLabel>
                <Input
                  id="ds-user"
                  value={form.username}
                  onChange={(e) => patch({ username: e.target.value })}
                  autoComplete="off"
                  spellCheck={false}
                  className={cn(inputCls, submitted && userMissing && "border-red/60")}
                />
                <FieldError id="ds-user-err">{submitted && userMissing ? "Username is required." : null}</FieldError>
              </div>
              <div>
                <FieldLabel htmlFor="ds-pass">Password</FieldLabel>
                <Input
                  id="ds-pass"
                  type="password"
                  value={form.secret}
                  onChange={(e) => patch({ secret: e.target.value })}
                  placeholder={keepSecret ? "•••••••• (unchanged)" : ""}
                  autoComplete="new-password"
                  className={cn(inputCls, submitted && secretMissing && "border-red/60")}
                />
                <FieldError id="ds-pass-err">{submitted && secretMissing ? "Password is required." : null}</FieldError>
              </div>
            </div>
          ) : form.auth_type === "bearer" ? (
            <div>
              <FieldLabel htmlFor="ds-token">Token</FieldLabel>
              <Input
                id="ds-token"
                type="password"
                value={form.secret}
                onChange={(e) => patch({ secret: e.target.value })}
                placeholder={keepSecret ? "•••••••• (unchanged)" : ""}
                autoComplete="off"
                spellCheck={false}
                className={cn(inputCls, "font-mono", submitted && secretMissing && "border-red/60")}
              />
              <FieldError id="ds-token-err">{submitted && secretMissing ? "Token is required." : null}</FieldError>
            </div>
          ) : null}
          {form.auth_type !== "none" ? (
            <p className="text-[11.5px] text-ink-3">Stored encrypted. It is never sent back to the browser.</p>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-3">
          <label htmlFor="ds-default" className="flex flex-col">
            <span className="text-[12.5px] font-medium text-ink">Set as default</span>
            <span className="text-[11.5px] text-ink-3">
              {isFirst
                ? "Your first data source is always the default."
                : editing?.is_default
                  ? "This is the default. Make another source default to change it."
                  : "Used when no data source is selected."}
            </span>
          </label>
          <Switch
            id="ds-default"
            checked={form.is_default || isFirst}
            disabled={isFirst || Boolean(editing?.is_default)}
            onCheckedChange={(is_default) => patch({ is_default })}
            className={cn(switchCls, "disabled:opacity-50")}
          />
        </div>

        <TestResultBox result={result} testing={test.isPending} />

        {save.isError ? (
          <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-red">
            {errorMessage(save.error)}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-5 py-3">
        <button
          type="button"
          onClick={() => {
            setTouched({ name: true, url: true })
            if (!errors.url) test.mutate()
          }}
          disabled={test.isPending}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border montic-elevated-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4 disabled:cursor-not-allowed disabled:opacity-50 md:h-8"
        >
          {test.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Test connection
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center rounded-[9px] px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink md:h-8"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending || !dbConfigured || (submitted && !valid)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#ededed] px-3.5 text-[13px] font-medium whitespace-nowrap text-[#111] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#ededed] md:h-8"
          >
            {save.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {editing ? "Save changes" : "Add data source"}
          </button>
        </div>
      </div>
    </form>
  )
}

export function DataSourceDialog({
  open,
  editing,
  onOpenChange,
}: {
  open: boolean
  editing: DataSource | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-full max-w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border montic-elevated text-ink outline-none sm:max-w-[520px]",
            "max-h-[calc(100dvh-3rem)] max-md:top-auto max-md:bottom-0 max-md:max-h-[92dvh] max-md:translate-y-0 max-md:rounded-b-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          <DataSourceForm key={editing?.id ?? "new"} editing={editing} onClose={() => onOpenChange(false)} />
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute top-3.5 right-3.5 grid size-8 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
