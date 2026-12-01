"use client"

import * as React from "react"
import { AlertTriangle, ChevronDown, Eye, Loader2, X } from "lucide-react"
import { toast } from "sonner"
import { Dialog as DialogPrimitive } from "radix-ui"
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { FilterDropdown } from "@/components/montic/filter-dropdown"
import { Segmented, StatusChip } from "@/components/montic/controls"
import {
  INTERVALS,
  JOBS,
  JOB_NAME_RE,
  MODULES,
  TIMEOUTS,
  buildSd,
  buildYaml,
  labelKeyError,
  parseEndpoint,
  toSeconds,
  type Config,
  type JobDef,
  type JobId,
} from "./data"
import { errorMessage, useDataSources } from "@/components/data-sources/api"
import { openAddDataSource } from "@/components/data-sources/store"
import { useSdInfo } from "@/components/settings/sd-api"
import { ChipInput, CodeBlock, FieldError, FieldLabel, LabelsEditor, inputCls, switchCls, type LabelRow } from "./primitives"

type TestResult = {
  address: string
  url: string
  ok: boolean
  status: number | null
  series: number | null
  latency_ms: number
  error?: string
  note?: string
}

type CheckResult = {
  address: string
  scraped: boolean
  scraped_by: { job: string; health: string; managed_by_montic: boolean }[]
  managed: boolean
  managed_targets: { id: string; job: string }[]
  data_source: { id: string; name: string } | null
}

function JobPicker({ value, onSelect }: { value: JobId | null; onSelect: (j: JobDef, viaClick: boolean) => void }) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const move = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key]
    if (!move) return
    e.preventDefault()
    const n = (i + move + JOBS.length) % JOBS.length
    refs.current[n]?.focus()
    onSelect(JOBS[n], false)
  }
  return (
    <div role="radiogroup" aria-labelledby="job-label" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {JOBS.map((j, i) => {
        const active = value === j.id
        const Icon = j.icon
        return (
          <button
            key={j.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (value === null && i === 0) ? 0 : -1}
            onClick={() => onSelect(j, true)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-start gap-2 rounded-lg border p-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active ? "border-[#4a4a4a] bg-surface-4" : "border-line-2 bg-surface-2 hover:border-[#333] hover:bg-surface-3",
            )}
          >
            <span className={cn("grid size-6 place-items-center rounded-md", active ? "bg-ink text-canvas" : "bg-surface-4 text-ink-2")}>
              <Icon className="size-3.5" />
            </span>
            <span className="flex w-full min-w-0 flex-col">
              <span className="truncate font-mono text-[12.5px] text-ink">{j.label}</span>
              <span className="truncate font-mono text-[11px] text-ink-3">{j.hint}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function AddTargetForm({ onClose }: { onClose: () => void }) {
  const [jobId, setJobId] = React.useState<JobId | null>(null)
  const [customName, setCustomName] = React.useState("")
  const [module, setModule] = React.useState("http_2xx")
  const [endpoints, setEndpoints] = React.useState<string[]>([])
  const [draft, setDraft] = React.useState("")
  const [epError, setEpError] = React.useState<string | null>(null)
  const [labels, setLabels] = React.useState<LabelRow[]>([{ id: 1, key: "env", value: "prod" }])
  const [adv, setAdv] = React.useState(false)
  const [path, setPath] = React.useState("/metrics")
  const [scheme, setScheme] = React.useState<"http" | "https">("http")
  const [interval, setIntervalV] = React.useState("30s")
  const [timeout, setTimeoutV] = React.useState("10s")
  const [skipTls, setSkipTls] = React.useState(false)
  const [basicAuth, setBasicAuth] = React.useState(false)
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [results, setResults] = React.useState<TestResult[] | null>(null)
  const [source, setSource] = React.useState("")
  const qc = useQueryClient()

  const dsQuery = useDataSources()
  const dbConfigured = dsQuery.data?.database_configured ?? true
  const promSources = (dsQuery.data?.data_sources ?? []).filter((d) => d.source === "db" && d.kind === "prometheus")
  const sourceId = promSources.some((d) => d.id === source)
    ? source
    : (promSources.find((d) => d.is_default)?.id ?? promSources[0]?.id ?? "")
  const sdInfo = useSdInfo()

  const endpointRef = React.useRef<HTMLInputElement>(null)
  const nameRef = React.useRef<HTMLInputElement>(null)
  const resultsRef = React.useRef<HTMLElement>(null)

  const job =JOBS.find((j) => j.id === jobId) ?? null
  const isCustom = jobId === "custom"
  const jobName = isCustom ? customName.trim() : (job?.id ?? "")
  const nameError = isCustom && customName && !JOB_NAME_RE.test(customName.trim()) ? "Start with a letter; use letters, digits, - and _." : null

  const invalidateTest = () => setResults(null)

  const selectJob = (j: JobDef, viaClick: boolean) => {
    if (j.id === jobId) {
      if (viaClick) (j.id === "custom" ? nameRef : endpointRef).current?.focus()
      return
    }
    setJobId(j.id)
    setPath(j.path)
    setModule("http_2xx")
    setEpError(null)
    invalidateTest()
    if (viaClick) setTimeout(() => (j.id === "custom" ? nameRef : endpointRef).current?.focus(), 0)
  }

  const commit = (raw: string) => {
    if (!job) {
      setEpError("Choose a job first.")
      setDraft(raw)
      return
    }
    const tokens = raw.split(/[\s,]+/).filter(Boolean)
    const next = [...endpoints]
    const bad: string[] = []
    let err: string | null = null
    for (const t of tokens) {
      const r = parseEndpoint(t, job, module)
      if ("error" in r) {
        bad.push(t)
        err ??= r.error
      } else if (!next.includes(r.value)) next.push(r.value)
    }
    setEndpoints(next)
    setDraft(bad.join(" "))
    setEpError(err)
    invalidateTest()
  }

  const rowErrors = labels.some((r) => labelKeyError(r.key) || (r.key && labels.some((o) => o.id !== r.id && o.key === r.key)))
  const timeoutError = toSeconds(timeout) > toSeconds(interval) ? "Timeout must not exceed the scrape interval." : null

  const checks = useQueries({
    queries: endpoints.map((ep) => ({
      queryKey: ["managed-targets", "check", ep, jobName, sourceId],
      queryFn: () =>
        apiFetch<CheckResult>(
          `/api/managed-targets/check?${new URLSearchParams({ address: ep, ...(jobName ? { job: jobName } : {}), ...(sourceId ? { ds: sourceId } : {}) })}`,
        ),
      staleTime: 15_000,
      retry: 0,
    })),
  })
  const dupes = endpoints
    .map((ep, i) => ({ ep, data: checks[i]?.data }))
    .filter((c): c is { ep: string; data: CheckResult } => Boolean(c.data && (c.data.scraped || c.data.managed)))
  const blocking = dupes.filter((d) => d.data.managed || d.data.scraped_by.some((s) => s.job === jobName))
  const checking = checks.some((c) => c.isFetching)

  const canSubmit =
    !!job &&
    (!isCustom || (!!jobName && !nameError)) &&
    endpoints.length > 0 &&
    !rowErrors &&
    !timeoutError &&
    blocking.length === 0 &&
    dbConfigured &&
    Boolean(sourceId)

  const cfg: Config | null = job
    ? {
        jobName,
        job,
        endpoints,
        module,
        labels: Object.fromEntries(labels.filter((r) => r.key && !labelKeyError(r.key)).map((r) => [r.key, r.value])),
        path,
        scheme,
        interval,
        timeout,
        skipTls,
        basicAuth,
        username,
      }
    : null

  const sd = cfg ? buildSd(cfg) : "[]"
  const yaml = cfg
    ? buildYaml(cfg, sdInfo.data?.base_url ?? "https://montic.example.com")
    : "# Choose a job to see its scrape block"

  const isBlackbox = job?.id === "blackbox"
  const test = useMutation({
    mutationFn: () =>
      Promise.all(
        endpoints.map((address) =>
          apiFetch<TestResult>("/api/managed-targets/test", {
            method: "POST",
            body: JSON.stringify({
              address,
              job: jobName || undefined,
              scheme,
              metrics_path: isBlackbox ? "/probe" : path || "/metrics",
              module: isBlackbox ? module : null,
              tls_skip_verify: skipTls,
              basic_auth_username: basicAuth ? username : null,
              basic_auth_password: basicAuth ? password : null,
            }),
          }).catch(
            (err): TestResult => ({
              address,
              url: address,
              ok: false,
              status: null,
              series: null,
              latency_ms: 0,
              error: errorMessage(err),
            }),
          ),
        ),
      ),
    onMutate: () => setResults(null),
    onSuccess: setResults,
  })
  const testing = test.isPending
  React.useEffect(() => {
    if (testing || results) resultsRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
  }, [testing, results])

  const runTest = () => {
    if (!endpoints.length || testing) return
    test.mutate()
  }

  const create = useMutation({
    mutationFn: () =>
      apiFetch<{ targets: { id: string }[] }>("/api/managed-targets", {
        method: "POST",
        body: JSON.stringify({
          data_source_id: sourceId || undefined,
          job: jobName,
          addresses: endpoints,
          scheme,
          metrics_path: isBlackbox ? "/probe" : path || "/metrics",
          scrape_interval: interval,
          scrape_timeout: timeout,
          module: isBlackbox ? module : null,
          labels: cfg?.labels ?? {},
          tls_skip_verify: skipTls,
          basic_auth_username: basicAuth ? username.trim() || null : null,
          basic_auth_password: basicAuth ? password || null : null,
        }),
      }),
    onSuccess: (res) => {
      const n = res.targets.length
      void qc.invalidateQueries({ queryKey: ["targets"] })
      void qc.invalidateQueries({ queryKey: ["servers"] })
      void qc.invalidateQueries({ queryKey: ["managed-targets"] })
      void qc.invalidateQueries({ queryKey: ["data-sources"] })
      void qc.invalidateQueries({ queryKey: ["sd-info"] })
      toast.success(`${n} target${n === 1 ? "" : "s"} added to ${jobName}`, {
        description: "Prometheus picks them up on its next http_sd refresh (needs this job's block in prometheus.yml).",
      })
      onClose()
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit || create.isPending) return
    create.mutate()
  }

  const endpointHint = !job
    ? undefined
    : job.id === "blackbox"
      ? module === "http_2xx"
        ? "URL"
        : module === "icmp"
          ? "host"
          : "host:port"
      : job.port
        ? `host:port · default :${job.port}`
        : "host:port"

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,1fr)_380px] md:overflow-hidden">
        <div className="min-w-0 space-y-5 px-4 py-4 sm:px-5 md:overflow-y-auto">
          {!dbConfigured ? (
            <div role="alert" className="flex gap-2.5 rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-ink-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red" />
              <p>
                <span className="text-ink">No database is configured.</span> montic stores the targets it serves to
                Prometheus in Postgres: set <span className="font-mono text-ink">DATABASE_URL</span> (see .env.example).
                The preview still shows the config to add by hand.
              </p>
            </div>
          ) : dsQuery.data && !sourceId ? (
            <div role="alert" className="flex gap-2.5 rounded-lg border border-yellow/25 bg-yellow/8 p-3 text-[12.5px] text-ink-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-yellow" />
              <p>
                Add a Prometheus data source first.{" "}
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
            </div>
          ) : null}
          {promSources.length > 1 ? (
            <section className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12.5px] font-medium text-ink">Data source</span>
              <FilterDropdown
                size="md"
                heading="Data source"
                options={promSources.map((d) => ({ value: d.id, label: d.name, hint: d.is_default ? "default" : undefined }))}
                value={sourceId}
                onValueChange={(v) => {
                  setSource(v)
                  invalidateTest()
                }}
                mono
                align="end"
              />
            </section>
          ) : null}
          <section>
            <div id="job-label" className="mb-1.5 text-[12.5px] font-medium text-ink">
              Job
            </div>
            <JobPicker value={jobId} onSelect={selectJob} />
            <p className="mt-2 min-h-4 text-[12px] text-ink-3" aria-live="polite">
              {job ? job.desc : "Pick the exporter type these endpoints run."}
            </p>
            {isCustom ? (
              <div className="mt-3">
                <FieldLabel htmlFor="job-name">Job name</FieldLabel>
                <Input
                  id="job-name"
                  ref={nameRef}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="redis"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? "job-name-err" : undefined}
                  className={cn(inputCls, "font-mono", nameError && "border-red/60")}
                />
                <FieldError id="job-name-err">{nameError}</FieldError>
              </div>
            ) : null}
          </section>

          <section>
            <FieldLabel htmlFor="endpoint-input" hint={endpointHint}>
              Endpoints
            </FieldLabel>
            <ChipInput
              id="endpoint-input"
              chips={endpoints}
              draft={draft}
              onDraft={(v) => {
                setDraft(v)
                if (epError) setEpError(null)
              }}
              onCommit={commit}
              onRemove={(c) => {
                setEndpoints((p) => p.filter((x) => x !== c))
                invalidateTest()
              }}
              error={epError}
              errorId="endpoint-err"
              inputRef={endpointRef}
              placeholder={job?.id === "blackbox" ? (module === "http_2xx" ? "https://example.com" : "example.com:443") : "10.0.1.14:9100"}
            />
            <FieldError id="endpoint-err">{epError}</FieldError>
            {dupes.length ? (
              <div
                role="alert"
                className={cn(
                  "mt-2 flex gap-2 rounded-lg border p-2.5 text-[12px] text-ink-2",
                  blocking.length ? "border-red/30 bg-red/6" : "border-yellow/25 bg-yellow/8",
                )}
              >
                <AlertTriangle className={cn("mt-px size-3.5 shrink-0", blocking.length ? "text-red" : "text-yellow")} />
                <ul className="min-w-0 space-y-1">
                  {dupes.map(({ ep, data }) => (
                    <li key={ep} className="break-words">
                      <span className="font-mono text-ink">{ep}</span>{" "}
                      {data.managed
                        ? `is already added in montic (job ${data.managed_targets[0]?.job ?? jobName}).`
                        : `is already scraped by ${data.data_source?.name ?? "Prometheus"} in job ${data.scraped_by.map((x) => `${x.job} (${x.health})`).join(", ")}.`}
                    </li>
                  ))}
                  <li className="text-ink-3">
                    {blocking.length
                      ? "Remove the duplicates to continue: adding them again would duplicate their series."
                      : "It is scraped under another job; adding it here creates a second set of series."}
                  </li>
                </ul>
              </div>
            ) : checking ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
                <Loader2 className="size-3 animate-spin" /> Checking for duplicates…
              </p>
            ) : null}
            <p className="mt-1.5 text-[11.5px] text-ink-3">Press Enter or comma to add. Paste several at once. Backspace removes the last.</p>
            {job?.id === "blackbox" ? (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-[12.5px] text-ink">Module</span>
                <FilterDropdown
                  size="md"
                  heading="Probe module"
                  options={MODULES}
                  value={module}
                  onValueChange={(v) => {
                    setModule(v)
                    setEndpoints([])
                    setEpError(null)
                    invalidateTest()
                  }}
                  mono
                />
              </div>
            ) : null}
          </section>

          <section>
            <FieldLabel hint="Applied to every endpoint">Labels</FieldLabel>
            <LabelsEditor rows={labels} onChange={setLabels} />
          </section>

          <section className="rounded-lg border border-line-2">
            <button
              type="button"
              onClick={() => setAdv((v) => !v)}
              aria-expanded={adv}
              aria-controls="advanced-panel"
              className="flex h-10 w-full items-center justify-between rounded-lg px-3 text-[12.5px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Advanced
              <ChevronDown className={cn("size-4 text-ink-3 transition-transform", adv && "rotate-180")} />
            </button>
            {adv ? (
              <div id="advanced-panel" className="space-y-4 border-t border-line-2 p-3">
                {job?.id !== "blackbox" ? (
                  <div>
                    <FieldLabel htmlFor="metrics-path">Metrics path</FieldLabel>
                    <Input id="metrics-path" value={path} onChange={(e) => setPath(e.target.value)} spellCheck={false} className={cn(inputCls, "font-mono")} />
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12.5px] text-ink">Scheme</span>
                  <Segmented
                    items={[
                      { value: "http", label: "http" },
                      { value: "https", label: "https" },
                    ]}
                    value={scheme}
                    onValueChange={(v) => setScheme(v as "http" | "https")}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1.5 text-[12.5px] text-ink">Scrape interval</div>
                    <FilterDropdown size="md" heading="Scrape interval" options={INTERVALS} value={interval} onValueChange={setIntervalV} mono className="w-full justify-between" />
                  </div>
                  <div>
                    <div className="mb-1.5 text-[12.5px] text-ink">Scrape timeout</div>
                    <FilterDropdown size="md" heading="Scrape timeout" options={TIMEOUTS} value={timeout} onValueChange={setTimeoutV} mono className="w-full justify-between" />
                  </div>
                </div>
                <FieldError id="timeout-err">{timeoutError}</FieldError>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="skip-tls" className="text-[12.5px] text-ink">
                    Skip TLS verify
                  </label>
                  <Switch id="skip-tls" checked={skipTls} onCheckedChange={setSkipTls} className={switchCls} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="basic-auth" className="text-[12.5px] text-ink">
                    Basic auth
                  </label>
                  <Switch id="basic-auth" checked={basicAuth} onCheckedChange={setBasicAuth} className={switchCls} />
                </div>
                {basicAuth ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="ba-user">Username</FieldLabel>
                      <Input id="ba-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className={inputCls} />
                    </div>
                    <div>
                      <FieldLabel htmlFor="ba-pass">Password</FieldLabel>
                      <Input id="ba-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={inputCls} />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          {results || testing ? (
            <section ref={resultsRef} aria-live="polite" className="rounded-lg border border-line-2 bg-surface-2 p-3">
              <div className="mb-2 font-mono text-[10.5px] tracking-wide text-ink-4 uppercase">Connection test</div>
              {testing ? (
                <div className="flex items-center gap-2 text-[12.5px] text-ink-2">
                  <Loader2 className="size-3.5 animate-spin" /> Testing {endpoints.length} endpoint{endpoints.length === 1 ? "" : "s"}…
                </div>
              ) : (
                <>
                  <ul className="space-y-1.5">
                    {results?.map((r) => (
                      <li key={r.address} className="flex min-w-0 flex-col gap-0.5 font-mono text-[12px] sm:flex-row sm:items-start sm:gap-3">
                        <span className="min-w-0 truncate text-ink-2 sm:flex-1" title={r.url}>
                          {r.address}
                        </span>
                        {r.ok ? (
                          <span className="text-green sm:text-right">
                            {[
                              r.status ? `${r.status} OK` : "reachable",
                              r.series !== null ? `${r.series.toLocaleString("en-US")} series` : null,
                              `${r.latency_ms}ms`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : (
                          <span className="min-w-0 break-words text-red sm:max-w-[60%] sm:text-right">{r.error ?? "failed"}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 text-[11.5px] text-ink-3">
                    Tested from montic&apos;s server, not from Prometheus.
                    {results?.some((r) => r.note) ? " " + results.find((r) => r.note)?.note : ""}
                  </p>
                </>
              )}
            </section>
          ) : null}
        </div>

        <aside className="min-w-0 border-t border-line bg-canvas/40 md:overflow-y-auto md:border-t-0 md:border-l">
          <button
            type="button"
            onClick={() => setPreviewOpen((v) => !v)}
            aria-expanded={previewOpen}
            aria-controls="preview-panel"
            className="flex h-10 w-full items-center justify-between px-4 text-[12.5px] font-medium text-ink md:hidden"
          >
            <span className="inline-flex items-center gap-2">
              <Eye className="size-4 text-ink-3" /> Preview
            </span>
            <ChevronDown className={cn("size-4 text-ink-3 transition-transform", previewOpen && "rotate-180")} />
          </button>
          <div id="preview-panel" className={cn("min-w-0 px-4 pb-4 md:block md:py-4", previewOpen ? "block" : "hidden")}>
            <Tabs defaultValue="sd" className="min-w-0 flex-col gap-3">
              <TabsList className="h-8 gap-0.5 rounded-lg border border-line-2 bg-surface p-0.5">
                {[
                  ["sd", "http_sd response"],
                  ["yml", "prometheus.yml"],
                ].map(([v, l]) => (
                  <TabsTrigger
                    key={v}
                    value={v}
                    className="h-6.5 flex-none rounded-md px-2.5 font-mono text-[11.5px] text-ink-2 data-[state=active]:border-transparent data-[state=active]:bg-surface-4 data-[state=active]:text-ink dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-surface-4"
                  >
                    {l}
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value="sd" className="min-w-0 space-y-2">
                <p className="text-[12px] text-ink-3">
                  montic serves this at <span className="font-mono text-ink-2">/api/sd/{jobName || "<job>"}</span>.
                </p>
                <CodeBlock code={sd} label="http_sd response" />
              </TabsContent>
              <TabsContent value="yml" className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {job ? <StatusChip tone="warn">Add this once</StatusChip> : null}
                  <span className="text-[12px] text-ink-3">
                    One block per job in prometheus.yml. Skip it if this job&apos;s http_sd block is already there.
                  </span>
                </div>
                <CodeBlock code={yaml} label="prometheus.yml" />
              </TabsContent>
            </Tabs>
          </div>
        </aside>
      </div>

      {create.isError ? (
        <p role="alert" className="shrink-0 border-t border-red/30 bg-red/6 px-4 py-2 text-[12.5px] text-red sm:px-5">
          {errorMessage(create.error)}
        </p>
      ) : null}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3 sm:px-5">
        <button
          type="button"
          onClick={runTest}
          disabled={!endpoints.length || testing}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line-2 bg-surface-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {testing ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Test connection
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 cursor-pointer items-center rounded-[9px] px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit || create.isPending}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#ededed] px-3 text-[13px] font-medium whitespace-nowrap text-[#111] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#ededed]"
          >
            {create.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {endpoints.length > 1 ? `Add ${endpoints.length} targets` : "Add target"}
          </button>
        </div>
      </div>
    </form>
  )
}

export function AddTargetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden border montic-elevated p-0 text-ink outline-none",
            "inset-x-0 bottom-0 max-h-[92dvh] w-full rounded-t-xl",
            "md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(740px,90dvh)] md:max-h-none md:w-[920px] md:max-w-[calc(100vw-2rem)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl",
            "data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <DialogTitle className="text-[15px] font-medium text-ink">Add target</DialogTitle>
              <DialogDescription className="mt-1.5 text-[12.5px] text-ink-3">
                Register endpoints for Prometheus to scrape through HTTP service discovery.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close"
              className="grid size-7 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink"
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <AddTargetForm onClose={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
