"use client"

import * as React from "react"
import { ArrowLeft, ArrowRight, Check, Database, FlaskConical, Loader2, Server } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api-client"
import { DEMO_PROMETHEUS } from "@/lib/demo"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/montic/controls"
import { FieldError, FieldLabel, inputCls } from "@/components/targets/add-target/primitives"
import { TestResultBox } from "@/components/data-sources/data-source-dialog"
import { errorMessage, type AuthType, type ConnectionResult } from "@/components/data-sources/api"
import { AuthCard } from "./auth-card"

type Mode = "demo" | "custom" | "existing"

type ExistingSource = { name: string; url: string }

const PRIMARY_BTN =
  "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] bg-[#ededed] px-3.5 text-[13px] font-medium whitespace-nowrap text-[#111] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#ededed]"
const SECONDARY_BTN =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border montic-elevated-2 px-3 text-[13px] text-ink transition-colors hover:bg-surface-4 disabled:cursor-not-allowed disabled:opacity-50"
const GHOST_BTN =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"

function usernameError(v: string) {
  const t = v.trim().toLowerCase()
  if (!t) return "Username is required."
  if (t.length < 3) return "At least 3 characters."
  if (t.length > 32) return "At most 32 characters."
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(t)) return "Use lowercase letters, digits, dots, dashes or underscores."
  return null
}

function passwordError(v: string) {
  if (!v) return "Password is required."
  if (v.length < 8) return "At least 8 characters."
  return null
}

function urlError(v: string) {
  const t = v.trim()
  if (!t) return "URL is required."
  try {
    const u = new URL(t)
    if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) throw new Error()
    return null
  } catch {
    return "Enter an http(s) URL, e.g. http://prometheus:9090"
  }
}

function dsNameError(v: string) {
  const t = v.trim()
  if (!t) return "Name is required."
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._ -]*$/.test(t)) return "Use letters, digits, spaces, dots, dashes or underscores."
  return null
}

function Steps({ step }: { step: 1 | 2 }) {
  const items = ["Account", "Data source"]
  return (
    <ol className="flex items-center gap-2 text-[12px]">
      {items.map((label, i) => {
        const n = i + 1
        const done = n < step
        const active = n === step
        return (
          <li key={label} className="flex items-center gap-2">
            {i > 0 ? <span className="h-px w-6 bg-line-2" aria-hidden="true" /> : null}
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border font-mono text-[11px]",
                done && "border-green/40 bg-green/15 text-green",
                active && "border-ink/60 bg-ink text-[#111]",
                !done && !active && "border-line-2 text-ink-3",
              )}
            >
              {done ? <Check className="size-3" /> : n}
            </span>
            <span className={cn(active ? "text-ink" : "text-ink-3")} aria-current={active ? "step" : undefined}>
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function Choice({
  value,
  selected,
  onSelect,
  icon: Icon,
  title,
  description,
  badge,
}: {
  value: Mode
  selected: boolean
  onSelect: (m: Mode) => void
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: React.ReactNode
  badge?: string
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors",
        selected ? "border-ink/40 bg-surface-3" : "border-line-2 bg-surface-2 hover:border-line-2 hover:bg-surface-3/60",
      )}
    >
      <input
        type="radio"
        name="ds-mode"
        value={value}
        checked={selected}
        onChange={() => onSelect(value)}
        className="sr-only"
      />
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg border",
          selected ? "border-ink/30 bg-surface-4 text-ink" : "border-line-2 text-ink-2",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[13px] font-medium text-ink">{title}</span>
          {badge ? (
            <span className="rounded-full bg-white/8 px-1.5 py-px text-[10.5px] text-ink-2">{badge}</span>
          ) : null}
        </span>
        <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-3">{description}</span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1 grid size-4 shrink-0 place-items-center rounded-full border",
          selected ? "border-ink bg-ink" : "border-line-2",
        )}
      >
        {selected ? <span className="size-1.5 rounded-full bg-[#111]" /> : null}
      </span>
    </label>
  )
}

export function SetupWizard({ existing }: { existing: ExistingSource[] }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [step, setStep] = React.useState<1 | 2>(1)

  const [account, setAccount] = React.useState({ username: "", password: "", confirm: "" })
  const [accountSubmitted, setAccountSubmitted] = React.useState(false)

  const [mode, setMode] = React.useState<Mode>(existing.length > 0 ? "existing" : "demo")
  const [ds, setDs] = React.useState({ name: "prometheus", url: "", auth_type: "none" as AuthType, username: "", secret: "" })
  const [dsSubmitted, setDsSubmitted] = React.useState(false)
  const [result, setResult] = React.useState<ConnectionResult | null>(null)

  const usernameRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => usernameRef.current?.focus(), [])

  const accountErrors = {
    username: usernameError(account.username),
    password: passwordError(account.password),
    confirm: account.confirm !== account.password ? "Passwords do not match." : null,
  }
  const accountValid = !accountErrors.username && !accountErrors.password && !accountErrors.confirm

  const dsErrors = {
    name: dsNameError(ds.name),
    url: urlError(ds.url),
    username: ds.auth_type === "basic" && !ds.username.trim() ? "Username is required." : null,
    secret: ds.auth_type !== "none" && !ds.secret ? (ds.auth_type === "basic" ? "Password is required." : "Token is required.") : null,
  }
  const dsValid = mode !== "custom" || Object.values(dsErrors).every((e) => !e)

  const patchDs = (p: Partial<typeof ds>) => {
    setDs((d) => ({ ...d, ...p }))
    setResult(null)
  }

  const connection = () =>
    mode === "demo"
      ? { url: DEMO_PROMETHEUS.url, auth_type: "none" as const }
      : {
          url: ds.url.trim(),
          auth_type: ds.auth_type,
          username: ds.auth_type === "basic" ? ds.username.trim() : null,
          secret: ds.auth_type === "none" ? null : ds.secret,
        }

  const test = useMutation({
    mutationFn: () =>
      apiFetch<ConnectionResult>("/api/setup/test", { method: "POST", body: JSON.stringify(connection()) }),
    onMutate: () => setResult(null),
    onSuccess: setResult,
    onError: (err) => setResult({ ok: false, error: errorMessage(err), latency_ms: 0 }),
  })

  const finish = useMutation({
    mutationFn: () =>
      apiFetch("/api/setup", {
        method: "POST",
        body: JSON.stringify({
          username: account.username.trim().toLowerCase(),
          password: account.password,
          data_source:
            mode === "custom" ? { mode, name: ds.name.trim(), ...connection() } : { mode },
        }),
      }),
    onSuccess: () => {
      queryClient.clear()
      router.replace("/")
    },
  })

  const submitAccount = (e: React.FormEvent) => {
    e.preventDefault()
    setAccountSubmitted(true)
    if (accountValid) setStep(2)
  }

  const submitDs = (e: React.FormEvent) => {
    e.preventDefault()
    setDsSubmitted(true)
    if (dsValid) finish.mutate()
  }

  const showAccount = (k: keyof typeof accountErrors) => accountSubmitted && accountErrors[k]
  const showDs = (k: keyof typeof dsErrors) => dsSubmitted && dsErrors[k]

  return (
    <AuthCard>
      <div className="border-b border-line px-6 pt-5 pb-4">
        <Steps step={step} />
        <h1 className="mt-4 text-[17px] leading-tight font-medium text-ink">
          {step === 1 ? "Welcome to montic" : "Connect a data source"}
        </h1>
        <p className="mt-1.5 text-[13px] text-ink-3">
          {step === 1
            ? "Create the admin account. You'll use it to sign in to this montic instance."
            : "Pick where montic reads metrics from. You can add more data sources later."}
        </p>
      </div>

      {step === 1 ? (
        <form onSubmit={submitAccount} noValidate>
          <div className="space-y-4 px-6 py-5">
            <div>
              <FieldLabel htmlFor="setup-username">Username</FieldLabel>
              <Input
                id="setup-username"
                ref={usernameRef}
                value={account.username}
                onChange={(e) => setAccount((a) => ({ ...a, username: e.target.value }))}
                placeholder="admin"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(showAccount("username"))}
                aria-describedby={showAccount("username") ? "setup-username-err" : undefined}
                className={cn(inputCls, showAccount("username") && "border-red/60")}
              />
              <FieldError id="setup-username-err">{showAccount("username")}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="setup-password" hint="At least 8 characters">
                Password
              </FieldLabel>
              <Input
                id="setup-password"
                type="password"
                value={account.password}
                onChange={(e) => setAccount((a) => ({ ...a, password: e.target.value }))}
                autoComplete="new-password"
                aria-invalid={Boolean(showAccount("password"))}
                aria-describedby={showAccount("password") ? "setup-password-err" : undefined}
                className={cn(inputCls, showAccount("password") && "border-red/60")}
              />
              <FieldError id="setup-password-err">{showAccount("password")}</FieldError>
            </div>
            <div>
              <FieldLabel htmlFor="setup-confirm">Confirm password</FieldLabel>
              <Input
                id="setup-confirm"
                type="password"
                value={account.confirm}
                onChange={(e) => setAccount((a) => ({ ...a, confirm: e.target.value }))}
                autoComplete="new-password"
                aria-invalid={Boolean(showAccount("confirm"))}
                aria-describedby={showAccount("confirm") ? "setup-confirm-err" : undefined}
                className={cn(inputCls, showAccount("confirm") && "border-red/60")}
              />
              <FieldError id="setup-confirm-err">{showAccount("confirm")}</FieldError>
            </div>
          </div>
          <div className="flex justify-end border-t border-line px-6 py-3">
            <button type="submit" className={PRIMARY_BTN} disabled={accountSubmitted && !accountValid}>
              Continue <ArrowRight className="size-3.5" />
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={submitDs} noValidate>
          <div className="space-y-4 px-6 py-5">
            <fieldset className="space-y-2">
              <legend className="sr-only">Data source</legend>
              {existing.length > 0 ? (
                <Choice
                  value="existing"
                  selected={mode === "existing"}
                  onSelect={(m) => {
                    setMode(m)
                    setResult(null)
                  }}
                  icon={Database}
                  title="Keep existing data sources"
                  badge={`${existing.length} found`}
                  description={
                    <span className="font-mono text-[11.5px]">
                      {existing
                        .slice(0, 2)
                        .map((s) => s.name)
                        .join(", ")}
                      {existing.length > 2 ? ` +${existing.length - 2}` : ""}
                    </span>
                  }
                />
              ) : null}
              <Choice
                value="demo"
                selected={mode === "demo"}
                onSelect={(m) => {
                  setMode(m)
                  setResult(null)
                }}
                icon={FlaskConical}
                title="Use the demo Prometheus"
                badge="Try it out"
                description={
                  <>
                    The public Prometheus demo server with live node_exporter metrics.{" "}
                    <span className="font-mono text-[11.5px] text-ink-2">{DEMO_PROMETHEUS.url.replace("https://", "")}</span>
                  </>
                }
              />
              <Choice
                value="custom"
                selected={mode === "custom"}
                onSelect={(m) => {
                  setMode(m)
                  setResult(null)
                }}
                icon={Server}
                title="Connect your own Prometheus"
                description="Point montic at a Prometheus server it can reach over HTTP(S)."
              />
            </fieldset>

            {mode === "custom" ? (
              <div className="space-y-4 rounded-lg border border-line-2 p-4">
                <div className="grid gap-3 sm:grid-cols-[2fr_3fr]">
                  <div>
                    <FieldLabel htmlFor="setup-ds-name">Name</FieldLabel>
                    <Input
                      id="setup-ds-name"
                      value={ds.name}
                      onChange={(e) => patchDs({ name: e.target.value })}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={Boolean(showDs("name"))}
                      className={cn(inputCls, showDs("name") && "border-red/60")}
                    />
                    <FieldError id="setup-ds-name-err">{showDs("name")}</FieldError>
                  </div>
                  <div>
                    <FieldLabel htmlFor="setup-ds-url">URL</FieldLabel>
                    <Input
                      id="setup-ds-url"
                      value={ds.url}
                      onChange={(e) => patchDs({ url: e.target.value })}
                      placeholder="http://prometheus:9090"
                      inputMode="url"
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={Boolean(showDs("url"))}
                      className={cn(inputCls, "font-mono", showDs("url") && "border-red/60")}
                    />
                    <FieldError id="setup-ds-url-err">{showDs("url")}</FieldError>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-ink">Authentication</span>
                  <Segmented
                    items={[
                      { value: "none", label: "None" },
                      { value: "basic", label: "Basic" },
                      { value: "bearer", label: "Bearer" },
                    ]}
                    value={ds.auth_type}
                    onValueChange={(auth_type) => patchDs({ auth_type: auth_type as AuthType, secret: "" })}
                  />
                </div>

                {ds.auth_type === "basic" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="setup-ds-user">Username</FieldLabel>
                      <Input
                        id="setup-ds-user"
                        value={ds.username}
                        onChange={(e) => patchDs({ username: e.target.value })}
                        autoComplete="off"
                        spellCheck={false}
                        className={cn(inputCls, showDs("username") && "border-red/60")}
                      />
                      <FieldError id="setup-ds-user-err">{showDs("username")}</FieldError>
                    </div>
                    <div>
                      <FieldLabel htmlFor="setup-ds-pass">Password</FieldLabel>
                      <Input
                        id="setup-ds-pass"
                        type="password"
                        value={ds.secret}
                        onChange={(e) => patchDs({ secret: e.target.value })}
                        autoComplete="off"
                        className={cn(inputCls, showDs("secret") && "border-red/60")}
                      />
                      <FieldError id="setup-ds-pass-err">{showDs("secret")}</FieldError>
                    </div>
                  </div>
                ) : ds.auth_type === "bearer" ? (
                  <div>
                    <FieldLabel htmlFor="setup-ds-token">Token</FieldLabel>
                    <Input
                      id="setup-ds-token"
                      type="password"
                      value={ds.secret}
                      onChange={(e) => patchDs({ secret: e.target.value })}
                      autoComplete="off"
                      spellCheck={false}
                      className={cn(inputCls, "font-mono", showDs("secret") && "border-red/60")}
                    />
                    <FieldError id="setup-ds-token-err">{showDs("secret")}</FieldError>
                  </div>
                ) : null}
              </div>
            ) : null}

            <TestResultBox result={result} testing={test.isPending} />

            {finish.isError ? (
              <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-red">
                {errorMessage(finish.error)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line px-6 py-3">
            <button type="button" className={GHOST_BTN} onClick={() => setStep(1)} disabled={finish.isPending}>
              <ArrowLeft className="size-3.5" /> Back
            </button>
            <div className="ml-auto flex items-center gap-2">
              {mode !== "existing" ? (
                <button
                  type="button"
                  className={SECONDARY_BTN}
                  disabled={test.isPending || (mode === "custom" && Boolean(dsErrors.url))}
                  onClick={() => test.mutate()}
                >
                  {test.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                  Test connection
                </button>
              ) : null}
              <button type="submit" className={PRIMARY_BTN} disabled={finish.isPending || (dsSubmitted && !dsValid)}>
                {finish.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
                Finish setup
              </button>
            </div>
          </div>
        </form>
      )}
    </AuthCard>
  )
}
