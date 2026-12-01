"use client"

import * as React from "react"
import { Check, Copy, KeyRound, Loader2, X } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { EXPIRY_OPTIONS, READ_TOOLS, type McpToolName, type TokenScope } from "@/lib/tokens"
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Segmented } from "@/components/montic/controls"
import { errorMessage } from "@/components/data-sources/api"
import { CodeBlock } from "@/components/servers/add-server/code-block"
import { FieldError, FieldLabel, inputCls } from "@/components/targets/add-target/primitives"
import { sdSnippet, useSdInfo } from "@/components/settings/sd-api"
import { useCreateToken, useUpdateToken, type ApiToken } from "./api"
import { ToolPicker } from "./permission-matrix"
import { claudeCodeSnippet, jsonConfigSnippet } from "./snippets"

const PRIMARY =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#ededed] px-3.5 text-[13px] font-medium whitespace-nowrap text-[#111] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#ededed] md:h-8"
const GHOST =
  "inline-flex h-9 cursor-pointer items-center rounded-[9px] px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink md:h-8"

export const SCOPE_LABEL: Record<TokenScope, string> = { service_discovery: "Service discovery", mcp: "MCP" }

export function TokenReveal({ token, className }: { token: string; className?: string }) {
  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(token)
      setCopied(true)
      toast("Token copied")
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }
  return (
    <div className={cn("rounded-lg border border-green/30 bg-green/6 p-3", className)}>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 rounded-md border border-line bg-canvas px-2.5 py-2 font-mono text-[12px] break-all text-ink select-all">
          {token}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy token"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-md border montic-elevated-2 text-ink-2 transition-colors hover:bg-surface-4 hover:text-ink"
        >
          {copied ? <Check className="size-4 text-green" /> : <Copy className="size-4" />}
        </button>
      </div>
      <p className="mt-2 text-[12px] text-ink-2">
        Copy it now: montic stores only a hash, so this token can&apos;t be shown again.
      </p>
    </div>
  )
}

function DialogShell({
  open,
  onOpenChange,
  locked,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  locked?: boolean
  children: React.ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (locked) e.preventDefault()
          }}
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-full max-w-full -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border montic-elevated text-ink outline-none sm:max-w-[560px]",
            "max-h-[calc(100dvh-3rem)] max-md:top-auto max-md:bottom-0 max-md:max-h-[92dvh] max-md:translate-y-0 max-md:rounded-b-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          {children}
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

function Header({ title, description }: { title: string; description: React.ReactNode }) {
  return (
    <div className="shrink-0 px-5 pt-5 pr-12">
      <DialogTitle className="flex items-center gap-2 text-[16px] leading-tight font-medium text-ink">
        <KeyRound className="size-4 text-ink-3" />
        {title}
      </DialogTitle>
      <DialogDescription className="mt-1.5 text-[13px] leading-5 text-ink-3">{description}</DialogDescription>
    </div>
  )
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3">
      {children}
    </div>
  )
}

function UsageSnippets({ scope, token }: { scope: TokenScope; token: string }) {
  const { data } = useSdInfo()
  const base = data?.base_url ?? "https://montic.example.com"
  const [client, setClient] = React.useState<"claude" | "json">("claude")
  if (scope === "service_discovery") {
    return (
      <div className="space-y-2">
        <p className="text-[12.5px] text-ink-2">Use it in prometheus.yml:</p>
        <CodeBlock code={sdSnippet(base, data?.jobs[0] ?? "node", { token })} label="Copy prometheus.yml snippet" />
      </div>
    )
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-ink-2">Connect an MCP client:</p>
        <Segmented
          items={[
            { value: "claude", label: "Claude Code" },
            { value: "json", label: "JSON config" },
          ]}
          value={client}
          onValueChange={(v) => setClient(v as "claude" | "json")}
        />
      </div>
      <CodeBlock
        code={client === "claude" ? claudeCodeSnippet(base, token) : jsonConfigSnippet(base, token)}
        label="Copy MCP config"
      />
    </div>
  )
}

export function CreateTokenDialog({
  open,
  onOpenChange,
  scope: initialScope = "service_discovery",
  lockScope,
  defaultName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  scope?: TokenScope
  lockScope?: boolean
  defaultName?: string
}) {
  const create = useCreateToken()
  const blank = React.useCallback(
    (scope: TokenScope) => ({
      scope,
      name: defaultName ?? (scope === "mcp" ? "claude" : "prometheus"),
      expiry: scope === "mcp" ? "90" : "never",
      tools: READ_TOOLS as McpToolName[],
    }),
    [defaultName],
  )
  const [form, setForm] = React.useState(() => blank(initialScope))
  const [plain, setPlain] = React.useState<string | null>(null)
  const [submitted, setSubmitted] = React.useState(false)

  const errors = {
    name: form.name.trim() ? null : "Name is required.",
    access: form.scope === "mcp" && form.tools.length === 0 ? "Pick at least one tool." : null,
  }
  const valid = !errors.name && !errors.access

  const change = (o: boolean) => {
    if (!o) {
      setTimeout(() => {
        setPlain(null)
        setSubmitted(false)
        setForm(blank(initialScope))
        create.reset()
      }, 150)
    }
    onOpenChange(o)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (!valid || create.isPending) return
    const days = EXPIRY_OPTIONS.find((o) => o.value === form.expiry)?.days ?? null
    create.mutate(
      {
        name: form.name.trim(),
        scope: form.scope,
        expires_in_days: days,
        tools: form.scope === "mcp" ? form.tools : undefined,
      },
      { onSuccess: (r) => setPlain(r.plain_token) },
    )
  }

  return (
    <DialogShell open={open} onOpenChange={change} locked={Boolean(plain)}>
      {plain ? (
        <>
          <Header
            title="Token created"
            description={`${SCOPE_LABEL[form.scope]} token “${form.name.trim()}”. Store it somewhere safe.`}
          />
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <TokenReveal token={plain} />
            <UsageSnippets scope={form.scope} token={plain} />
          </div>
          <Footer>
            <button type="button" onClick={() => change(false)} className={PRIMARY}>
              Done
            </button>
          </Footer>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <Header
            title="Create API token"
            description={
              form.scope === "mcp"
                ? "For AI assistants and other MCP clients that call montic's /mcp endpoint."
                : "Prometheus sends this token when it calls montic's http_sd endpoints."
            }
          />
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {lockScope ? null : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-ink">Type</span>
                <Segmented<TokenScope>
                  items={[
                    { value: "service_discovery", label: "Service discovery" },
                    { value: "mcp", label: "MCP" },
                  ]}
                  value={form.scope}
                  onValueChange={(scope) => setForm((f) => ({ ...blank(scope), name: f.name === blank(f.scope).name ? blank(scope).name : f.name }))}
                />
              </div>
            )}

            <div>
              <FieldLabel htmlFor="token-name" hint="To recognise it later">
                Name
              </FieldLabel>
              <Input
                id="token-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                autoComplete="off"
                spellCheck={false}
                maxLength={64}
                aria-invalid={submitted && Boolean(errors.name)}
                className={cn(inputCls, submitted && errors.name && "border-red/60")}
              />
              <FieldError id="token-name-err">{submitted ? errors.name : null}</FieldError>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-col">
                <span className="text-[12.5px] font-medium text-ink">Expires</span>
                <span className="text-[11.5px] text-ink-3">
                  {form.expiry === "never" ? "Valid until you revoke it." : "Stops working after this period."}
                </span>
              </span>
              <Segmented
                items={EXPIRY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                value={form.expiry}
                onValueChange={(expiry) => setForm((f) => ({ ...f, expiry }))}
              />
            </div>

            {form.scope === "mcp" ? (
              <div>
                <ToolPicker value={form.tools} onChange={(tools) => setForm((f) => ({ ...f, tools }))} />
                <FieldError id="token-access-err">{submitted ? errors.access : null}</FieldError>
              </div>
            ) : null}

            {create.isError ? (
              <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-red">
                {errorMessage(create.error)}
              </p>
            ) : null}
          </div>
          <Footer>
            <DialogPrimitive.Close type="button" className={GHOST}>
              Cancel
            </DialogPrimitive.Close>
            <button type="submit" disabled={create.isPending || (submitted && !valid)} className={PRIMARY}>
              {create.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              Create token
            </button>
          </Footer>
        </form>
      )}
    </DialogShell>
  )
}

export function EditTokenDialog({
  token,
  onOpenChange,
}: {
  token: ApiToken | null
  onOpenChange: (open: boolean) => void
}) {
  const update = useUpdateToken()
  const [name, setName] = React.useState("")
  const [tools, setTools] = React.useState<McpToolName[]>(READ_TOOLS)
  const [last, setLast] = React.useState<ApiToken | null>(token)

  if (token && token !== last) {
    setLast(token)
    setName(token.name)
    setTools(token.tools)
  }
  const close = (open: boolean) => {
    if (!open) setTimeout(() => update.reset(), 150)
    onOpenChange(open)
  }
  const shown = token ?? last
  const isMcp = shown?.scope === "mcp"
  const valid = name.trim().length > 0 && (!isMcp || tools.length > 0)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!shown || !valid) return
    update.mutate(
      { id: shown.id, name: name.trim(), ...(isMcp ? { tools } : {}) },
      {
        onSuccess: () => {
          toast.success(`${name.trim()} updated`, {
            description: isMcp ? "The new tool list applies to the next request." : undefined,
          })
          close(false)
        },
      },
    )
  }

  return (
    <DialogShell open={token !== null} onOpenChange={close}>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <Header
          title={isMcp ? "Edit tools" : "Rename token"}
          description={
            <>
              <span className="font-mono text-ink-2">{shown?.prefix}…</span> · the token value stays the same.
            </>
          }
        />
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <FieldLabel htmlFor="edit-token-name">Name</FieldLabel>
            <Input
              id="edit-token-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              className={inputCls}
            />
          </div>
          {isMcp ? (
            <div>
              <ToolPicker value={tools} onChange={setTools} />
              {tools.length === 0 ? (
                <FieldError id="edit-access-err">Pick at least one tool.</FieldError>
              ) : null}
            </div>
          ) : null}
          {update.isError ? (
            <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-red">
              {errorMessage(update.error)}
            </p>
          ) : null}
        </div>
        <Footer>
          <DialogPrimitive.Close type="button" className={GHOST}>
            Cancel
          </DialogPrimitive.Close>
          <button type="submit" disabled={update.isPending || !valid} className={PRIMARY}>
            {update.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save
          </button>
        </Footer>
      </form>
    </DialogShell>
  )
}
