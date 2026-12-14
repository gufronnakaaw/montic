"use client"

import { AlertTriangle, Check, Clock, Loader2, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { endpoint as endpointOf, type ServerForm } from "./validation"

export type TargetStatus = {
  id: string
  status: "pending" | "up" | "down"
  discovered: boolean
  last_error: string | null
  last_scrape: string | null
  scrape_url: string | null
  instance: string | null
  data_source: { id: string; name: string } | null
  preview: { cpu_pct: number | null; mem_pct: number | null; disk_pct: number | null; uptime_seconds: number | null } | null
  exporter_check: { node_exporter: boolean; looks_like: { job: string; exporter: string } | null } | null
  prometheus_error?: string
}

export type WrongExporterActions = {
  moveToTargets: (job: string) => void
  remove: () => void
  pending: boolean
  error: string | null
}

export type VerifyState = {
  saving: boolean
  saveError: string | null
  saved: boolean
  status: TargetStatus | undefined
  elapsed: number
  timedOut: boolean
  sdUrl: string
}

type RowState = "done" | "loading" | "idle" | "error" | "warn"

function Row({ state, children }: { state: RowState; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-[13px]">
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-full border",
          state === "done" && "border-green/40 bg-green/15 text-green",
          state === "error" && "border-red/40 bg-red/15 text-red",
          state === "warn" && "border-yellow/40 bg-yellow/15 text-yellow",
          (state === "loading" || state === "idle") && "border-line-2 text-ink-3",
        )}
      >
        {state === "done" ? <Check className="size-3" strokeWidth={3} /> : null}
        {state === "error" ? <X className="size-3" strokeWidth={3} /> : null}
        {state === "warn" ? <Clock className="size-3" strokeWidth={2.5} /> : null}
        {state === "loading" ? <Loader2 className="size-3 animate-spin" /> : null}
      </span>
      <span className={state === "idle" ? "text-ink-4" : state === "loading" ? "text-ink-2" : "text-ink"}>{children}</span>
    </li>
  )
}

function Meter({ label, value, pct }: { label: string; value: string; pct: number | null }) {
  return (
    <div className="rounded-md border border-line bg-surface-2 p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[11px] text-ink-3">{label}</span>
        <span className="font-mono text-[12.5px] text-ink">{value}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-4">
        <div
          className={cn("h-full rounded-full", pct !== null && pct >= 90 ? "bg-red" : pct !== null && pct >= 75 ? "bg-yellow" : "bg-green")}
          style={{ width: `${Math.max(0, Math.min(100, pct ?? 0))}%` }}
        />
      </div>
    </div>
  )
}

const pct = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${v < 10 ? v.toFixed(1) : Math.round(v)}%`)

function uptime(s: number | null | undefined) {
  if (s === null || s === undefined) return "–"
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  return `${Math.round(s / 86400)}d`
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

function WrongExporter({
  endpoint,
  looksLike,
  actions,
}: {
  endpoint: string
  looksLike: { job: string; exporter: string } | null
  actions: WrongExporterActions
}) {
  const job = looksLike?.job ?? "custom"
  const windows = looksLike?.job === "windows"
  return (
    <div className="rounded-lg border border-yellow/30 bg-yellow/6 p-4">
      <div className="flex items-center gap-2 text-[14px] font-medium text-yellow">
        <AlertTriangle className="size-4 shrink-0" />
        <span className="min-w-0 break-words">This isn&apos;t node_exporter</span>
      </div>
      <p className="mt-2 text-[12.5px] text-ink-2">
        Prometheus can scrape <span className="font-mono break-all text-ink">{endpoint}</span>
        {looksLike ? (
          <>
            , and it looks like <span className="text-ink">{looksLike.exporter}</span>
          </>
        ) : null}
        . It doesn&apos;t expose <span className="font-mono text-ink">node_*</span> metrics, so it won&apos;t show up
        under Servers. Servers need node_exporter, usually on port <span className="font-mono text-ink">9100</span>.
      </p>
      {windows ? (
        <p className="mt-2 text-[12.5px] text-ink-3">Windows servers aren&apos;t supported under Servers yet.</p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={actions.pending}
          onClick={() => actions.moveToTargets(job)}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4 disabled:opacity-50"
        >
          {actions.pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Keep as scrape target <span className="font-mono text-[12px] text-ink-3">job={job}</span>
        </button>
        <button
          type="button"
          disabled={actions.pending}
          onClick={actions.remove}
          className="inline-flex h-8 cursor-pointer items-center rounded-md px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink disabled:opacity-50"
        >
          Remove it
        </button>
      </div>
      {actions.error ? <p className="mt-2 text-[12px] text-red">{actions.error}</p> : null}
    </div>
  )
}

export function StepVerify({
  form,
  state,
  onRetry,
  wrongExporter,
}: {
  form: ServerForm
  state: VerifyState
  onRetry: () => void
  wrongExporter: WrongExporterActions
}) {
  const name = form.name.trim()
  const endpoint = endpointOf(form)
  const { saving, saveError, saved, status, elapsed, timedOut } = state
  const notNode = status?.status === "up" && status.exporter_check?.node_exporter === false
  const up = status?.status === "up" && !notNode
  const down = status?.status === "down"
  const discovered = Boolean(status?.discovered)
  const p = status?.preview

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ul className="flex flex-col gap-3" aria-live="polite">
        <Row state={saveError ? "error" : saved ? "done" : saving ? "loading" : "idle"}>
          {saved ? "Saved to montic" : saveError ? "Couldn't save" : "Saving to montic…"}
        </Row>
        <Row state={!saved ? "idle" : discovered ? "done" : timedOut ? "warn" : "loading"}>
          {discovered
            ? `Prometheus discovered the target${status?.data_source ? ` (${status.data_source.name})` : ""}`
            : timedOut
              ? "Not discovered by Prometheus yet"
              : `Waiting for Prometheus to discover it via http_sd${saved ? ` · ${clock(elapsed)}` : ""}`}
        </Row>
        <Row state={up || notNode ? "done" : down ? "error" : discovered ? "loading" : "idle"}>
          {up || notNode ? "First scrape succeeded" : down ? "Scrape failed" : "First scrape"}
        </Row>
        {notNode ? <Row state="error">Not a node_exporter endpoint</Row> : null}
      </ul>

      {notNode ? (
        <WrongExporter endpoint={status?.instance ?? endpoint} looksLike={status?.exporter_check?.looks_like ?? null} actions={wrongExporter} />
      ) : null}

      {saveError ? (
        <div className="rounded-lg border border-red/30 bg-red/6 p-4">
          <div className="flex items-center gap-2 text-[14px] font-medium text-red">
            <AlertTriangle className="size-4" />
            The server was not saved
          </div>
          <p className="mt-2 text-[12.5px] break-words text-ink-2">{saveError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-md border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4"
          >
            Try again
          </button>
        </div>
      ) : null}

      {up ? (
        <div className="rounded-lg border border-green/30 bg-green/6 p-4">
          <div className="flex items-center gap-2 text-[14px] font-medium text-green-2">
            <span className="size-2 shrink-0 rounded-full bg-green" />
            <span className="min-w-0 break-words">{name} is up</span>
          </div>
          <p className="mt-1 font-mono text-[12px] break-all text-ink-2">{status?.instance ?? endpoint}</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Meter label="CPU" value={pct(p?.cpu_pct)} pct={p?.cpu_pct ?? null} />
            <Meter label="Memory" value={pct(p?.mem_pct)} pct={p?.mem_pct ?? null} />
            <Meter label="Disk" value={pct(p?.disk_pct)} pct={p?.disk_pct ?? null} />
            <Meter label="Uptime" value={uptime(p?.uptime_seconds)} pct={null} />
          </div>
        </div>
      ) : null}

      {down ? (
        <div className="rounded-lg border border-red/30 bg-red/6 p-4">
          <div className="flex items-center gap-2 text-[14px] font-medium text-red">
            <AlertTriangle className="size-4" />
            Prometheus can&apos;t scrape {name}
          </div>
          <p className="mt-2 rounded-md border border-line bg-canvas p-2.5 font-mono text-[12px] break-all text-ink-2">
            {status?.last_error || "The last scrape failed."}
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[12.5px] text-ink-2">
            <li>Is the node_exporter service running on the host?</li>
            {form.port.trim() ? (
              <li>Is port {form.port.trim()} open to the Prometheus server?</li>
            ) : (
              <li>Does the reverse proxy forward /metrics to node_exporter?</li>
            )}
            <li>Is the host or IP correct and reachable from Prometheus?</li>
          </ul>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-md border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4"
          >
            Check again
          </button>
        </div>
      ) : null}

      {saved && timedOut && !discovered ? (
        <div className="rounded-lg border border-yellow/30 bg-yellow/6 p-4">
          <div className="flex items-center gap-2 text-[14px] font-medium text-yellow">
            <Clock className="size-4" />
            Prometheus hasn&apos;t picked up {name} yet
          </div>
          <p className="mt-2 text-[12.5px] text-ink-2">
            The server is saved in montic and will show up as soon as Prometheus discovers it. Usually this means:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[12.5px] text-ink-2">
            <li>
              <span className="font-mono text-ink">prometheus.yml</span> doesn&apos;t have the http_sd job from the
              previous step yet (or Prometheus wasn&apos;t reloaded).
            </li>
            <li>
              Prometheus can&apos;t reach <span className="font-mono break-all text-ink">{state.sdUrl}</span>, e.g. montic
              runs on localhost while Prometheus is elsewhere, or the token is wrong (check Prometheus&apos; targets
              page for http_sd errors).
            </li>
            <li>http_sd refreshes every 30s, so give it a moment after reloading.</li>
          </ul>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-md border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4"
          >
            Keep waiting
          </button>
        </div>
      ) : null}

      {status?.prometheus_error ? (
        <p className="text-[12px] text-ink-3">
          Couldn&apos;t ask Prometheus for its targets: <span className="font-mono break-all">{status.prometheus_error}</span>
        </p>
      ) : null}
    </div>
  )
}
