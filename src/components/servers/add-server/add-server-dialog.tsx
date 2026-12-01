"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertTriangle, Check, Info, Loader2, X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { errorMessage, useDataSources } from "@/components/data-sources/api"
import { openAddDataSource } from "@/components/data-sources/store"
import { useSdInfo } from "@/components/settings/sd-api"
import { StepDetails } from "./step-details"
import { StepInstall } from "./step-install"
import { StepVerify, type TargetStatus } from "./step-verify"
import { activeLabels, isValid, validate, type ServerForm } from "./validation"

const STEPS = ["Details", "Install", "Verify"]
const POLL_MS = 3000
const POLL_LIMIT_S = 120

type CheckResult = {
  scraped: boolean
  scraped_by: { job: string; health: string; scrape_url: string; managed_by_montic: boolean }[]
  managed: boolean
  managed_targets: { id: string; job: string; display_name: string | null }[]
  data_source: { id: string; name: string } | null
  prometheus_error?: string
}

type Created = { id: string; data_source_id: string }

const initialForm = (): ServerForm => ({
  name: "",
  host: "",
  port: "9100",
  source: "",
  interval: "15s",
  labels: [{ id: crypto.randomUUID(), key: "env", value: "prod" }],
})

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = i < step
        const current = i === step
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="flex items-center gap-2">
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border font-mono text-[11px]",
                done && "border-green/40 bg-green/15 text-green",
                current && "border-ink bg-ink text-canvas",
                !done && !current && "border-line-2 text-ink-4",
              )}
            >
              {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn("text-[12.5px]", current ? "text-ink" : done ? "text-ink-2" : "text-ink-4")}>
              {label}
              <span className="sr-only">{done ? " (done)" : current ? " (current)" : " (upcoming)"}</span>
            </span>
            {i < STEPS.length - 1 ? (
              <span aria-hidden="true" className={cn("mx-1 h-px w-5 sm:w-8", done ? "bg-green/40" : "bg-line-2")} />
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}

function Btn({
  variant,
  className,
  ...props
}: React.ComponentProps<"button"> & { variant: "primary" | "outline" | "ghost" }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40 md:h-8",
        variant === "primary" && "bg-[#ededed] text-[#111] hover:bg-white",
        variant === "outline" && "border montic-elevated-2 text-ink hover:bg-surface-4",
        variant === "ghost" && "text-ink-2 hover:bg-surface-3 hover:text-ink",
        className,
      )}
    />
  )
}

function Notice({ tone, children }: { tone: "warn" | "error" | "muted" | "info"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "muted" || tone === "info" ? undefined : "alert"}
      className={cn(
        "flex gap-2.5 rounded-lg border p-3 text-[12.5px] text-ink-2",
        tone === "warn" && "border-yellow/25 bg-yellow/8",
        tone === "error" && "border-red/30 bg-red/6",
        (tone === "muted" || tone === "info") && "border-line-2 bg-surface-2",
      )}
    >
      {tone === "muted" ? (
        <Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin text-ink-3" />
      ) : tone === "info" ? (
        <Info className="mt-0.5 size-4 shrink-0 text-blue" />
      ) : (
        <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", tone === "warn" ? "text-yellow" : "text-red")} />
      )}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

const NON_NODE_PORTS: Record<string, string> = {
  "9113": "nginx_exporter",
  "9104": "mysqld_exporter",
  "9187": "postgres_exporter",
  "9121": "redis_exporter",
  "9216": "mongodb_exporter",
  "9101": "haproxy_exporter",
  "9117": "apache_exporter",
  "9115": "blackbox_exporter",
  "9182": "windows_exporter",
  "8080": "cAdvisor",
  "9090": "Prometheus",
}

function Wizard({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const router = useRouter()
  const [step, setStep] = React.useState(0)
  const [form, setForm] = React.useState<ServerForm>(initialForm)
  const [touched, setTouched] = React.useState({ name: false, host: false, port: false })
  const [submitted, setSubmitted] = React.useState(false)
  const [token, setToken] = React.useState<string | null>(null)
  const [created, setCreated] = React.useState<Created | null>(null)
  const [savedSig, setSavedSig] = React.useState<string | null>(null)
  const [pollStart, setPollStart] = React.useState(0)
  const [now, setNow] = React.useState(0)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)

  const dsQuery = useDataSources()
  const dbConfigured = dsQuery.data?.database_configured ?? true
  const promSources = (dsQuery.data?.data_sources ?? []).filter((d) => d.source === "db" && d.kind === "prometheus")
  const sources = promSources.map((d) => ({ value: d.id, label: d.name, hint: d.is_default ? "default" : undefined }))
  const defaultSource = promSources.find((d) => d.is_default)?.id ?? promSources[0]?.id ?? ""
  const source = promSources.some((d) => d.id === form.source) ? form.source : defaultSource
  const sourceName = promSources.find((d) => d.id === source)?.name

  const sd = useSdInfo()

  const errors = React.useMemo(() => validate(form), [form])
  const valid = isValid(errors)
  const show = {
    name: submitted || touched.name,
    host: submitted || touched.host,
    port: submitted || touched.port,
    labels: true,
  }

  const address = !errors.host && !errors.port ? `${form.host.trim()}:${form.port.trim()}` : ""
  const debouncedAddress = useDebounced(address, 400)
  const checkAddress = address && debouncedAddress === address ? address : ""
  const check = useQuery({
    queryKey: ["managed-targets", "check", checkAddress, "node", source],
    queryFn: () =>
      apiFetch<CheckResult>(
        `/api/managed-targets/check?${new URLSearchParams({ address: checkAddress, job: "node", ...(source ? { ds: source } : {}) })}`,
      ),
    enabled: Boolean(checkAddress) && step === 0,
    staleTime: 15_000,
    retry: 0,
  })
  const checking = Boolean(address) && (address !== debouncedAddress || check.isFetching)
  const ownTarget = created && check.data?.managed_targets.some((t) => t.id === created.id)
  const duplicate = Boolean(!ownTarget && check.data && (check.data.scraped || check.data.managed))

  React.useEffect(() => {
    nameRef.current?.focus()
  }, [])
  React.useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 })
  }, [step])

  const payload = () => ({
    job: "node",
    address: `${form.host.trim()}:${form.port.trim()}`,
    display_name: form.name.trim(),
    scrape_interval: form.interval,
    labels: Object.fromEntries(activeLabels(form).map((l) => [l.key.trim(), l.value.trim()])),
  })
  const signature = JSON.stringify({ ...payload(), source })

  const startPolling = () => {
    const t = Date.now()
    setPollStart(t)
    setNow(t)
  }

  const save = useMutation({
    mutationFn: async (): Promise<Created> => {
      if (created && created.data_source_id === source) {
        const r = await apiFetch<{ target: Created }>(`/api/managed-targets/${created.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload()),
        })
        return r.target
      }
      if (created) await apiFetch(`/api/managed-targets/${created.id}`, { method: "DELETE" })
      const r = await apiFetch<{ targets: Created[] }>("/api/managed-targets", {
        method: "POST",
        body: JSON.stringify({ ...payload(), data_source_id: source || undefined }),
      })
      return r.targets[0]
    },
    onSuccess: (t) => {
      setCreated(t)
      setSavedSig(signature)
      startPolling()
      void qc.invalidateQueries({ queryKey: ["targets"] })
      void qc.invalidateQueries({ queryKey: ["servers"] })
      void qc.invalidateQueries({ queryKey: ["managed-targets"] })
      void qc.invalidateQueries({ queryKey: ["data-sources"] })
    },
  })

  const elapsed = pollStart ? Math.max(0, Math.floor((now - pollStart) / 1000)) : 0
  const timedOut = elapsed >= POLL_LIMIT_S

  const status = useQuery({
    queryKey: ["managed-targets", created?.id, "status"],
    queryFn: () => apiFetch<TargetStatus>(`/api/managed-targets/${created!.id}/status`),
    enabled: step === 2 && Boolean(created) && !save.isPending,
    refetchInterval: (q) => (q.state.data?.status === "up" || timedOut ? false : POLL_MS),
    refetchIntervalInBackground: true,
    retry: 0,
    staleTime: 0,
  })
  const up = status.data?.status === "up"
  const notNode = up && status.data?.exporter_check?.node_exporter === false

  const fixWrong = useMutation({
    mutationFn: async (action: { kind: "move"; job: string } | { kind: "remove" }) => {
      if (!created) return action
      if (action.kind === "move") {
        await apiFetch(`/api/managed-targets/${created.id}`, {
          method: "PATCH",
          body: JSON.stringify({ job: action.job }),
        })
      } else {
        await apiFetch(`/api/managed-targets/${created.id}`, { method: "DELETE" })
      }
      return action
    },
    onSuccess: (action) => {
      void qc.invalidateQueries({ queryKey: ["targets"] })
      void qc.invalidateQueries({ queryKey: ["servers"] })
      void qc.invalidateQueries({ queryKey: ["managed-targets"] })
      if (action.kind === "move") {
        toast.success(`Moved to Scrape targets as job ${action.job}`, {
          action: { label: "Open", onClick: () => router.push(`/targets?job=${encodeURIComponent(action.job)}`) },
        })
      } else {
        toast.success(`${form.host.trim()}:${form.port.trim()} removed`)
      }
      onClose()
    },
  })

  React.useEffect(() => {
    if (step !== 2 || !pollStart || up || timedOut) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [step, pollStart, up, timedOut])

  const next = () => {
    if (step === 0) {
      setSubmitted(true)
      if (!valid || duplicate || checking || !dbConfigured || !source) return
    }
    if (step === 1 && (!created || savedSig !== signature)) save.mutate()
    else if (step === 1) startPolling()
    setStep((s) => s + 1)
  }

  const retry = () => {
    if (save.isError) {
      save.mutate()
      return
    }
    startPolling()
    void status.refetch()
  }

  const done = () => {
    const name = form.name.trim()
    toast.success(`${name} added`, {
      description: notNode
        ? "Saved, but it isn't node_exporter, so it only shows under Scrape targets."
        : up
          ? "Prometheus is scraping it."
          : "Saved. It appears once Prometheus discovers it through http_sd.",
    })
    onClose()
  }

  const blockedReason = !dbConfigured
    ? "db"
    : dsQuery.data && !source
      ? "no-source"
      : null

  const endpointNotice = !address ? null : checking && !check.data ? (
    <Notice tone="muted">Checking whether {address} is already monitored…</Notice>
  ) : check.data && duplicate ? (
    <Notice tone="warn">
      {check.data.managed && !check.data.scraped ? (
        <p>
          <span className="font-mono text-ink">{address}</span> is already added in montic
          {check.data.managed_targets[0]?.display_name ? (
            <>
              {" "}
              as <span className="text-ink">{check.data.managed_targets[0].display_name}</span>
            </>
          ) : null}
          .
        </p>
      ) : (
        <p>
          <span className="font-mono text-ink">{address}</span> is already scraped by{" "}
          {check.data.data_source?.name ? <span className="text-ink">{check.data.data_source.name}</span> : "Prometheus"}{" "}
          in job{check.data.scraped_by.length > 1 ? "s" : ""}{" "}
          {check.data.scraped_by.map((s, i) => (
            <React.Fragment key={`${s.job}-${i}`}>
              {i ? ", " : ""}
              <span className="font-mono text-ink">{s.job}</span>
              <span className="text-ink-3"> ({s.health})</span>
            </React.Fragment>
          ))}
          {check.data.scraped_by.some((s) => s.managed_by_montic) ? " through montic" : ""}. Adding it again would
          duplicate its metrics.
        </p>
      )}
    </Notice>
  ) : NON_NODE_PORTS[form.port.trim()] ? (
    <Notice tone="info">
      <p>
        Port <span className="font-mono text-ink">{form.port.trim()}</span> is usually{" "}
        <span className="text-ink">{NON_NODE_PORTS[form.port.trim()]}</span>. Servers need node_exporter (default port{" "}
        <span className="font-mono text-ink">9100</span>). For other exporters,{" "}
        <Link href="/targets?add=target" onClick={onClose} className="text-ink underline underline-offset-2">
          add a scrape target
        </Link>{" "}
        instead.
      </p>
    </Notice>
  ) : check.isError ? (
    <Notice tone="warn">
      <p>Couldn&apos;t check for duplicates: {errorMessage(check.error)}</p>
    </Notice>
  ) : check.data?.prometheus_error ? (
    <Notice tone="warn">
      <p>
        Couldn&apos;t ask Prometheus whether it already scrapes this address:{" "}
        <span className="font-mono break-all">{check.data.prometheus_error}</span>
      </p>
    </Notice>
  ) : null

  return (
    <>
      <div className="shrink-0 px-5 pt-5 pr-12">
        <DialogTitle className="text-[16px] leading-tight font-medium text-ink">Add server</DialogTitle>
        <DialogDescription className="mt-1.5 text-[13px] text-ink-3">
          Register a machine running node_exporter with your Prometheus.
        </DialogDescription>
        <div className="mt-4 overflow-x-auto pb-1">
          <Stepper step={step} />
        </div>
      </div>

      <div
        ref={bodyRef}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-4"
        onKeyDown={(e) => {
          if (step === 0 && e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
            e.preventDefault()
            next()
          }
        }}
      >
        {step === 0 ? (
          <div className="flex flex-col gap-4">
            {blockedReason === "db" ? (
              <Notice tone="error">
                <p className="text-ink">No database is configured</p>
                <p className="mt-1">
                  montic stores the servers it serves to Prometheus in Postgres. Set{" "}
                  <span className="font-mono text-ink">DATABASE_URL</span> (see .env.example) and restart montic, or add
                  the server to prometheus.yml by hand.
                </p>
              </Notice>
            ) : blockedReason === "no-source" ? (
              <Notice tone="warn">
                <p>
                  Add a Prometheus data source first: servers are served to that Prometheus.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      setTimeout(openAddDataSource, 50)
                    }}
                    className="cursor-pointer text-ink underline underline-offset-2"
                  >
                    Add data source
                  </button>
                </p>
              </Notice>
            ) : null}
            <StepDetails
              form={{ ...form, source }}
              errors={errors}
              show={show}
              nameRef={nameRef}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              onBlur={(k) => setTouched((t) => ({ ...t, [k]: true }))}
              sources={sources}
              endpointNotice={endpointNotice}
            />
          </div>
        ) : step === 1 ? (
          <StepInstall form={form} token={token} onToken={setToken} onNavigate={onClose} />
        ) : (
          <StepVerify
            form={form}
            onRetry={retry}
            wrongExporter={{
              moveToTargets: (job) => fixWrong.mutate({ kind: "move", job }),
              remove: () => fixWrong.mutate({ kind: "remove" }),
              pending: fixWrong.isPending,
              error: fixWrong.isError ? errorMessage(fixWrong.error) : null,
            }}
            state={{
              saving: save.isPending,
              saveError: save.isError ? errorMessage(save.error) : null,
              saved: Boolean(created) && !save.isPending && !save.isError,
              status: status.data,
              elapsed,
              timedOut,
              sdUrl: `${sd.data?.base_url ?? ""}/api/sd/node`,
            }}
          />
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-line bg-surface px-5 py-3">
        {step < 2 ? (
          <Btn variant="ghost" onClick={onClose} className="-ml-2">
            Cancel
          </Btn>
        ) : (
          <span className="min-w-0 truncate font-mono text-[11.5px] text-ink-3">
            {sourceName ? `via ${sourceName}` : null}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {step > 0 ? (
            <Btn variant="outline" onClick={() => setStep((s) => s - 1)} disabled={save.isPending}>
              Back
            </Btn>
          ) : null}
          {step < 2 ? (
            <Btn
              variant="primary"
              onClick={next}
              disabled={step === 0 && (!valid || duplicate || Boolean(blockedReason) || (submitted && checking))}
            >
              {step === 0 && checking && submitted ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {step === 1 ? (created && savedSig === signature ? "Next" : "Save & verify") : "Next"}
            </Btn>
          ) : (
            <Btn variant="primary" onClick={done} disabled={!created || save.isPending || save.isError}>
              Done
            </Btn>
          )}
        </div>
      </div>

      <DialogPrimitive.Close
        aria-label="Close"
        className="absolute top-3.5 right-3.5 grid size-8 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="size-4" />
      </DialogPrimitive.Close>
    </>
  )
}

export function AddServerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-full max-w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border montic-elevated text-ink outline-none sm:max-w-[640px]",
            "max-h-[calc(100dvh-3rem)] max-md:top-auto max-md:bottom-0 max-md:max-h-[92dvh] max-md:translate-y-0 max-md:rounded-b-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          <Wizard onClose={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
