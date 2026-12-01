"use client"

import * as React from "react"
import type { LucideIcon } from "lucide-react"
import {
  Ban,
  ChevronRight,
  Copy,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Plug,
  Plus,
  Radar,
  ShieldCheck,
  Trash2,
} from "lucide-react"
import { useQueryStates } from "nuqs"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { filterOptions, tokensSearchParams, type TokenTab } from "@/lib/search-params"
import {
  allowedTools,
  MCP_TOOLS,
  RESOURCE_INFO,
  TOKEN_RESOURCES,
  type TokenResource,
  type TokenScope,
} from "@/lib/tokens"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Panel, PanelHeader } from "@/components/montic/panel"
import { Segmented, StatusChip } from "@/components/montic/controls"
import { EmptyState, ErrorState, Skeleton, StateButton } from "@/components/montic/states"
import { ConfirmDialog } from "@/components/data-sources/confirm-dialog"
import { errorMessage } from "@/components/data-sources/api"
import { CodeBlock } from "@/components/servers/add-server/code-block"
import { useSdInfo } from "@/components/settings/sd-api"
import { relative, useTokenAction, useTokens, type ApiToken } from "./api"
import { claudeCodeSnippet, jsonConfigSnippet, mcpUrl } from "./snippets"
import { SdSetupPanel } from "./sd-setup-panel"
import { CreateTokenDialog, EditTokenDialog } from "./token-dialogs"

const TAB_SCOPE: Record<TokenTab, TokenScope> = { sd: "service_discovery", mcp: "mcp" }
const TH = "font-mono text-[10.5px] tracking-[0.04em] text-ink-4 uppercase"
const DAY = 86_400_000

const COLS: Record<TokenTab, string> = {
  sd: "md:grid md:grid-cols-[minmax(0,1fr)_180px_32px] md:items-center md:gap-6",
  mcp: "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,300px)_180px_32px] md:items-center md:gap-6",
}

const RESOURCE_SHORT: Record<TokenResource, string> = {
  metrics: "metrics",
  servers: "servers",
  targets: "targets",
  data_sources: "sources",
}

const MENU_ITEM =
  "h-8 cursor-pointer gap-2 rounded-md px-2 text-[13px] text-[#c9c9c9] focus:bg-surface-4 focus:text-ink [&_svg]:size-3.5 [&_svg]:text-ink-3"

function recentlyUsed(t: ApiToken) {
  return t.last_used_at !== null && Date.now() - new Date(t.last_used_at).getTime() < DAY
}

function remaining(created: string, expires: string, now = Date.now()) {
  const start = new Date(created).getTime()
  const end = new Date(expires).getTime()
  return { left: Math.max(0, Math.min(1, (end - now) / Math.max(1, end - start))), soon: end - now < 7 * DAY }
}

function TokenIcon({ token: t }: { token: ApiToken }) {
  const dot =
    t.status === "revoked" ? "bg-ink-4" : t.status === "expired" ? "bg-yellow" : recentlyUsed(t) ? "bg-green" : "bg-surface-4"
  return (
    <span
      className={cn(
        "relative grid size-9 shrink-0 place-items-center rounded-[10px] border",
        t.status === "active" ? "border-line-2 bg-surface-2 text-ink-2" : "border-line bg-surface text-ink-4",
      )}
    >
      {t.scope === "mcp" ? <Plug className="size-4" /> : <Radar className="size-4" />}
      <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-surface", dot)} />
    </span>
  )
}

function AccessStrip({ tools: names }: { tools: readonly string[] }) {
  const tools = allowedTools(names)
  const writes = tools.filter((t) => t.access === "write").length
  return (
    <span className="flex min-w-0 flex-col gap-1.5">
      <span className="flex flex-wrap gap-1">
        {TOKEN_RESOURCES.map((r) => {
          const group = MCP_TOOLS.filter((t) => t.resource === r)
          const picked = tools.filter((t) => t.resource === r)
          const write = picked.some((t) => t.access === "write")
          return (
            <span
              key={r}
              title={`${RESOURCE_INFO[r].label}: ${picked.length ? picked.map((t) => t.name).join(", ") : "no tools"}`}
              className={cn(
                "inline-flex h-5.5 items-center gap-1 rounded-md border px-1.5 font-mono text-[10.5px] whitespace-nowrap",
                write && "border-yellow/25 bg-yellow/8 text-yellow",
                !write && picked.length > 0 && "border-line-2 bg-surface-2 text-ink-2",
                picked.length === 0 && "border-dashed border-line-2 text-ink-4",
              )}
            >
              {RESOURCE_SHORT[r]}
              <span className="tabular-nums opacity-70">
                {picked.length}/{group.length}
              </span>
            </span>
          )
        })}
      </span>
      <span className="font-mono text-[10.5px] text-ink-4" title={tools.map((x) => x.name).join(", ")}>
        {tools.length} of {MCP_TOOLS.length} tools{writes ? ` · ${writes} can write` : ""}
      </span>
    </span>
  )
}

function Lifetime({ token: t }: { token: ApiToken }) {
  if (t.status === "revoked") {
    return <span className="font-mono text-[11.5px] text-ink-4">revoked {relative(t.revoked_at)}</span>
  }
  if (!t.expires_at) {
    return (
      <span className="flex flex-col gap-1.5">
        <span className="font-mono text-[11.5px] text-ink-3">never expires</span>
        <span className="h-1 w-full rounded-full bg-[repeating-linear-gradient(90deg,var(--montic-line-2)_0_4px,transparent_4px_7px)]" />
      </span>
    )
  }
  if (t.status === "expired") {
    return <span className="font-mono text-[11.5px] text-yellow">expired {relative(t.expires_at)}</span>
  }
  const { left, soon } = remaining(t.created_at, t.expires_at)
  return (
    <span className="flex flex-col gap-1.5">
      <span className={cn("font-mono text-[11.5px]", soon ? "text-yellow" : "text-ink-3")}>
        expires {relative(t.expires_at)}
      </span>
      <span className="h-1 w-full overflow-hidden rounded-full bg-surface-3">
        <span
          className={cn("block h-full rounded-full", soon ? "bg-yellow" : "bg-ink-3")}
          style={{ width: `${Math.max(left * 100, 3)}%` }}
        />
      </span>
    </span>
  )
}

function TokenMenu({
  token: t,
  onEdit,
  onAction,
}: {
  token: ApiToken
  onEdit: () => void
  onAction: (kind: "revoke" | "remove") => void
}) {
  const copyPrefix = async () => {
    try {
      await navigator.clipboard.writeText(t.prefix)
      toast("Prefix copied")
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`Actions for ${t.name}`}
        className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-surface-3 data-[state=open]:text-ink"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4} collisionPadding={8} className="w-48 rounded-[10px] p-1">
        {t.status === "active" ? (
          <DropdownMenuItem className={MENU_ITEM} onSelect={onEdit}>
            {t.scope === "mcp" ? <ShieldCheck /> : <Pencil />}
            {t.scope === "mcp" ? "Edit tools" : "Rename"}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem className={MENU_ITEM} onSelect={copyPrefix}>
          <Copy /> Copy prefix
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-line" />
        {t.status === "active" ? (
          <DropdownMenuItem
            className={cn(MENU_ITEM, "text-red focus:bg-red/10 focus:text-red [&_svg]:text-red")}
            onSelect={() => onAction("revoke")}
          >
            <Ban /> Revoke
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            className={cn(MENU_ITEM, "text-red focus:bg-red/10 focus:text-red [&_svg]:text-red")}
            onSelect={() => onAction("remove")}
          >
            <Trash2 /> Remove from list
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TokenRow({
  token: t,
  tab,
  onEdit,
  onAction,
}: {
  token: ApiToken
  tab: TokenTab
  onEdit: () => void
  onAction: (kind: "revoke" | "remove") => void
}) {
  const active = t.status === "active"
  return (
    <li
      className={cn(
        "relative flex flex-wrap items-center max-md:pr-12 gap-x-4 gap-y-3 border-t border-line px-4 py-3.5 transition-colors first:border-t-0 hover:bg-surface-2/40",
        COLS[tab],
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <TokenIcon token={t} />
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className={cn("truncate text-[13.5px]", active ? "text-ink" : "text-ink-3 line-through decoration-ink-4")}>
              {t.name}
            </span>
            {!active ? <StatusChip tone={t.status === "expired" ? "warn" : "neutral"}>{t.status}</StatusChip> : null}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-mono text-[11px] text-ink-4">
            <span className="text-ink-3">{t.prefix}…</span>
            <span aria-hidden>·</span>
            <span>created {relative(t.created_at)}</span>
            <span aria-hidden>·</span>
            <span className={cn(recentlyUsed(t) && active && "text-green")}>
              {t.last_used_at ? `used ${relative(t.last_used_at)}` : "never used"}
            </span>
          </span>
        </span>
      </span>
      {tab === "mcp" ? (
        <span className="max-md:w-full max-md:pl-12">
          <AccessStrip tools={t.tools} />
        </span>
      ) : null}
      <span className="max-md:w-full max-md:pl-12">
        <Lifetime token={t} />
      </span>
      <span className="flex justify-end max-md:absolute max-md:top-3.5 max-md:right-3">
        <TokenMenu token={t} onEdit={onEdit} onAction={onAction} />
      </span>
    </li>
  )
}

function TokenList({ tab, onCreate }: { tab: TokenTab; onCreate: () => void }) {
  const { data, isPending, isError, error, refetch } = useTokens()
  const act = useTokenAction()
  const [editing, setEditing] = React.useState<ApiToken | null>(null)
  const [confirm, setConfirm] = React.useState<{ kind: "revoke" | "remove"; token: ApiToken } | null>(null)
  const [showInactive, setShowInactive] = React.useState(false)

  const all = (data?.tokens ?? []).filter((t) => t.scope === TAB_SCOPE[tab])
  const active = all.filter((t) => t.status === "active")
  const inactive = all.filter((t) => t.status !== "active")

  if (isPending) {
    return (
      <ul>
        {[0, 1].map((i) => (
          <li key={i} className="flex items-center gap-3 border-t border-line px-4 py-3.5 first:border-t-0">
            <Skeleton className="size-9 rounded-[10px]" />
            <span className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-64" />
            </span>
          </li>
        ))}
      </ul>
    )
  }
  if (isError) {
    return <ErrorState message={errorMessage(error)} action={<StateButton onClick={() => refetch()}>Retry</StateButton>} />
  }

  const row = (t: ApiToken) => (
    <TokenRow
      key={t.id}
      token={t}
      tab={tab}
      onEdit={() => setEditing(t)}
      onAction={(kind) => setConfirm({ kind, token: t })}
    />
  )

  return (
    <>
      {active.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title={tab === "mcp" ? "No active MCP tokens" : "No active service discovery tokens"}
          description={
            !data?.database_configured
              ? "Set DATABASE_URL to create API tokens."
              : tab === "mcp"
                ? "Create one to let Claude Code, Cursor or another MCP client read your metrics."
                : "Prometheus needs one to call montic's http_sd endpoints."
          }
          action={data?.database_configured ? <StateButton onClick={onCreate}>Create token</StateButton> : null}
        />
      ) : (
        <>
          <div className={cn("hidden border-b border-line px-4 py-2", COLS[tab])}>
            <span className={TH}>Token</span>
            {tab === "mcp" ? <span className={TH}>Access</span> : null}
            <span className={TH}>Lifetime</span>
            <span />
          </div>
          <ul className="relative">{active.map(row)}</ul>
        </>
      )}

      {inactive.length ? (
        <div className="border-t border-line">
          <button
            type="button"
            aria-expanded={showInactive}
            onClick={() => setShowInactive((v) => !v)}
            className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left font-mono text-[11.5px] text-ink-3 transition-colors hover:bg-surface-2/40 hover:text-ink-2"
          >
            <ChevronRight className={cn("size-3.5 transition-transform duration-150", showInactive && "rotate-90")} />
            Revoked and expired
            <span className="rounded-full bg-surface-3 px-1.5 text-[10.5px] leading-4.5 text-ink-3">{inactive.length}</span>
          </button>
          {showInactive ? <ul className="relative border-t border-line opacity-80">{inactive.map(row)}</ul> : null}
        </div>
      ) : null}
      <EditTokenDialog token={editing} onOpenChange={(o) => !o && setEditing(null)} />
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(o) => {
          if (!o) {
            setConfirm(null)
            act.reset()
          }
        }}
        title={confirm?.kind === "remove" ? `Remove ${confirm.token.name}?` : `Revoke ${confirm?.token.name ?? "token"}?`}
        description={
          confirm?.kind === "remove"
            ? "The token disappears from this list. This can't be undone."
            : confirm?.token.scope === "mcp"
              ? "MCP clients using this token get 403 from /mcp straight away."
              : "Prometheus servers using this token get 403 from /api/sd and stop discovering montic's targets until you give them a new token."
        }
        confirmLabel={confirm?.kind === "remove" ? "Remove" : "Revoke"}
        destructive
        pending={act.isPending}
        error={act.isError ? errorMessage(act.error) : null}
        onConfirm={() =>
          confirm &&
          act.mutate(confirm, {
            onSuccess: () => {
              toast.success(confirm.kind === "revoke" ? `${confirm.token.name} revoked` : `${confirm.token.name} removed`)
              setConfirm(null)
            },
          })
        }
      />
    </>
  )
}

function McpConnectPanel() {
  const { data } = useSdInfo()
  const base = data?.base_url ?? "https://montic.example.com"
  const [client, setClient] = React.useState<"claude" | "json">("claude")
  return (
    <Panel>
      <PanelHeader
        title="Connect a client"
        query="Streamable HTTP · one bearer token per client"
        actions={
          <Segmented
            items={[
              { value: "claude", label: "Claude Code" },
              { value: "json", label: "JSON config" },
            ]}
            value={client}
            onValueChange={(v) => setClient(v as "claude" | "json")}
          />
        }
      />
      <div className="space-y-3 px-4 pt-3 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-3">
          Endpoint
          <code className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[12px] text-ink">{mcpUrl(base)}</code>
        </div>
        {data ? (
          <CodeBlock
            code={client === "claude" ? claudeCodeSnippet(base) : jsonConfigSnippet(base)}
            label="Copy MCP config"
          />
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
        <ul className="space-y-1 text-[12px] leading-5 text-ink-3">
          <li>Replace the placeholder with a token from the list above. It is shown in full only once, when created.</li>
          <li>Clients see only the tools the token&apos;s access allows. Access changes apply to the next request.</li>
          <li>Works with clients that let you set a header (Claude Code, Cursor, VS Code). Clients that require OAuth can&apos;t connect yet.</li>
          {data && !data.public_url_configured ? (
            <li>
              The URL uses this page&apos;s address. Set <span className="font-mono text-ink-2">MONTIC_PUBLIC_URL</span> if
              clients reach montic at another address.
            </li>
          ) : null}
        </ul>
      </div>
    </Panel>
  )
}

const TABS: { value: TokenTab; label: string; caption: string; icon: LucideIcon }[] = [
  { value: "sd", label: "Service discovery", caption: "Prometheus http_sd", icon: Radar },
  { value: "mcp", label: "MCP", caption: "Claude Code, Cursor, VS Code", icon: Plug },
]

function TokenTabs({
  value,
  counts,
  onValueChange,
}: {
  value: TokenTab
  counts: Record<TokenTab, number> | null
  onValueChange: (tab: TokenTab) => void
}) {
  const refs = React.useRef<Partial<Record<TokenTab, HTMLButtonElement | null>>>({})
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    e.preventDefault()
    const i = TABS.findIndex((t) => t.value === value)
    const next = TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length].value
    onValueChange(next)
    refs.current[next]?.focus()
  }
  return (
    <div role="tablist" aria-label="Token type" onKeyDown={onKeyDown} className="flex border-b border-line px-2">
      {TABS.map((t) => {
        const active = t.value === value
        const Icon = t.icon
        return (
          <button
            key={t.value}
            ref={(el) => {
              refs.current[t.value] = el
            }}
            id={`tokens-tab-${t.value}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`tokens-panel-${t.value}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onValueChange(t.value)}
            className="group relative flex min-w-0 cursor-pointer items-center gap-2.5 rounded-t-lg px-3 pt-3 pb-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink/40 focus-visible:ring-inset"
          >
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-lg border transition-colors",
                active
                  ? "border-line-2 bg-surface-3 text-ink"
                  : "border-line bg-surface-2 text-ink-3 group-hover:text-ink-2",
              )}
            >
              <Icon className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    "truncate text-[13.5px] transition-colors",
                    active ? "text-ink" : "text-ink-2 group-hover:text-ink",
                  )}
                >
                  {t.label}
                </span>
                {counts ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 font-mono text-[11px] leading-4.5 tabular-nums",
                      active ? "bg-ink text-canvas" : "bg-surface-3 text-ink-3",
                    )}
                  >
                    {counts[t.value]}
                  </span>
                ) : null}
              </span>
              <span className="hidden truncate font-mono text-[11px] text-ink-4 sm:block">{t.caption}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "absolute inset-x-3 -bottom-px h-0.5 origin-center rounded-full bg-ink transition-[transform,opacity] duration-200",
                active ? "scale-x-100 opacity-100" : "scale-x-50 opacity-0",
              )}
            />
          </button>
        )
      })}
    </div>
  )
}

export function TokensView() {
  const [{ type: tab }, setParams] = useQueryStates(tokensSearchParams, filterOptions)
  const { data } = useTokens()
  const [creating, setCreating] = React.useState(false)
  const count = (scope: TokenScope) => (data?.tokens ?? []).filter((t) => t.scope === scope && t.status === "active").length

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-3 pt-3 pb-3 md:gap-4 md:px-4 md:pt-4 md:pb-4">
      <Panel>
        <PanelHeader
          title="API tokens"
          query="Let Prometheus and MCP clients call montic without signing in"
          actions={
            data?.database_configured === false ? null : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] bg-[#ededed] px-3 text-[13px] font-medium whitespace-nowrap text-[#111] transition-colors hover:bg-white"
              >
                <Plus className="size-3.5" /> Create token
              </button>
            )
          }
        />
        <TokenTabs
          value={tab}
          counts={data ? { sd: count("service_discovery"), mcp: count("mcp") } : null}
          onValueChange={(type) => setParams({ type })}
        />
        <div id={`tokens-panel-${tab}`} role="tabpanel" aria-labelledby={`tokens-tab-${tab}`}>
          <TokenList key={tab} tab={tab} onCreate={() => setCreating(true)} />
        </div>
      </Panel>

      {tab === "mcp" ? <McpConnectPanel /> : <SdSetupPanel />}

      <CreateTokenDialog key={tab} open={creating} onOpenChange={setCreating} scope={TAB_SCOPE[tab]} />
    </div>
  )
}
