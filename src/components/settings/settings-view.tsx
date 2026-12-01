"use client"

import * as React from "react"
import { Activity, Database, Pencil, Plus, Server, Star, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { Panel, PanelHeader } from "@/components/montic/panel"
import { StatusChip } from "@/components/montic/controls"
import { EmptyState, ErrorState, Skeleton, StateButton } from "@/components/montic/states"
import {
  AUTH_LABEL,
  KIND_LABEL,
  errorMessage,
  useDataSources,
  type DataSource,
} from "@/components/data-sources/api"
import { DataSourceMenu, useDataSourceActions } from "@/components/data-sources/data-source-menu"
import { HealthDot } from "@/components/data-sources/health-dot"
import { openAddDataSource, openDataSourceDialog } from "@/components/data-sources/store"

function SmallButton({
  children,
  onClick,
  icon: Icon,
  disabled,
  destructive,
  className,
}: {
  children: React.ReactNode
  onClick?: () => void
  icon?: React.ComponentType<{ className?: string }>
  disabled?: boolean
  destructive?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-[12.5px] whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        destructive ? "text-red hover:bg-red/10" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
        className,
      )}
    >
      {Icon ? <Icon className="size-3.5" /> : null}
      {children}
    </button>
  )
}

function OutlineButton({ children, onClick, icon: Icon }: { children: React.ReactNode; onClick?: () => void; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line-2 bg-surface-2 px-3 text-[13px] whitespace-nowrap text-ink transition-colors hover:bg-surface-4"
    >
      {Icon ? <Icon className="size-3.5" /> : null}
      {children}
    </button>
  )
}

const TH = "font-mono text-[10.5px] tracking-[0.04em] text-ink-4 uppercase"

const DS_COLS = "md:grid md:grid-cols-[minmax(0,1.2fr)_104px_minmax(0,1.6fr)_70px_84px_auto] md:items-center md:gap-4"

function DataSourceRow({ ds }: { ds: DataSource }) {
  const { setDefault, test } = useDataSourceActions()
  const editable = ds.source === "db"
  return (
    <li className={cn("flex flex-col gap-1.5 border-t border-line px-4 py-3 first:border-t-0", DS_COLS)}>
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-[13.5px] text-ink">{ds.name}</span>
        {ds.is_default ? <StatusChip tone="up">default</StatusChip> : null}
        {ds.source === "env" ? <StatusChip tone="neutral">env</StatusChip> : null}
        <DataSourceMenu ds={ds} touch className="-my-1 ml-auto md:hidden" />
      </div>
      <span className="text-[12.5px] text-ink-2 max-md:hidden">{KIND_LABEL[ds.kind]}</span>
      <span className="min-w-0 truncate font-mono text-[12px] text-ink-3" title={ds.url}>
        <span className="md:hidden">{KIND_LABEL[ds.kind]} · </span>
        {ds.url}
      </span>
      <span className="text-[12.5px] text-ink-2 max-md:hidden">{AUTH_LABEL[ds.auth_type]}</span>
      <span className="flex items-center gap-3 max-md:text-[12px]">
        <HealthDot ds={ds} withLabel />
        <span className="font-mono text-[11.5px] text-ink-3 md:hidden">auth: {AUTH_LABEL[ds.auth_type].toLowerCase()}</span>
        {ds.managed_targets ? (
          <span className="font-mono text-[11.5px] text-ink-3 md:hidden">{ds.managed_targets} managed</span>
        ) : null}
      </span>
      <div className="hidden items-center justify-end gap-0.5 md:flex">
        <SmallButton icon={Activity} onClick={() => test.mutate(ds)} disabled={test.isPending}>
          Test
        </SmallButton>
        {editable ? (
          <>
            <SmallButton icon={Pencil} onClick={() => openDataSourceDialog({ kind: "edit", ds })}>
              Edit
            </SmallButton>
            <SmallButton
              icon={Star}
              onClick={() => setDefault.mutate(ds)}
              disabled={ds.is_default || setDefault.isPending}
              className={ds.is_default ? "invisible" : undefined}
            >
              Default
            </SmallButton>
            <SmallButton icon={Trash2} destructive onClick={() => openDataSourceDialog({ kind: "delete", ds })}>
              Delete
            </SmallButton>
          </>
        ) : (
          <span className="px-2 font-mono text-[11px] text-ink-4">read-only</span>
        )}
      </div>
    </li>
  )
}

function DataSourcesPanel() {
  const { data, isPending, isError, error, refetch } = useDataSources()
  const list = data?.data_sources ?? []
  return (
    <Panel id="data-sources" className="scroll-mt-16">
      <PanelHeader
        title="Data sources"
        query="Prometheus and Alertmanager servers montic reads from"
        actions={data?.database_configured ? <OutlineButton icon={Plus} onClick={openAddDataSource}>Add data source</OutlineButton> : null}
      />
      <div className="mt-3 border-t border-line">
        {list.length ? (
          <div className={cn("hidden px-4 py-2", DS_COLS)}>
            <span className={TH}>Name</span>
            <span className={TH}>Type</span>
            <span className={TH}>URL</span>
            <span className={TH}>Auth</span>
            <span className={TH}>Status</span>
            <span className={cn(TH, "text-right")}>Actions</span>
          </div>
        ) : null}
        {isPending ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : isError ? (
          <ErrorState message={errorMessage(error)} action={<StateButton onClick={() => refetch()}>Retry</StateButton>} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No data sources"
            description={
              data?.database_configured
                ? "Add your Prometheus server to start monitoring."
                : "Set PROMETHEUS_URL, or configure DATABASE_URL to add data sources here."
            }
            action={data?.database_configured ? <StateButton onClick={openAddDataSource}>Add data source</StateButton> : null}
          />
        ) : (
          <ul className="md:border-t md:border-line">
            {list.map((ds) => (
              <DataSourceRow key={ds.id} ds={ds} />
            ))}
          </ul>
        )}
      </div>
    </Panel>
  )
}

function DatabasePanel() {
  const { data, isPending } = useDataSources()
  const configured = data?.database_configured
  return (
    <Panel id="database" className="scroll-mt-16">
      <PanelHeader
        title="Database"
        query="PostgreSQL storage for montic's own settings"
        actions={
          isPending ? null : configured ? (
            <StatusChip tone="up">configured</StatusChip>
          ) : (
            <StatusChip tone="warn">not configured</StatusChip>
          )
        }
      />
      <div className="flex gap-3 px-4 pt-3 pb-4 text-[13px] leading-5 text-ink-3">
        <Server className="mt-0.5 size-4 shrink-0 text-ink-4" />
        {configured === false ? (
          <p>
            montic runs read-only from <span className="font-mono text-ink-2">PROMETHEUS_URL</span>. Set{" "}
            <span className="font-mono text-ink-2">DATABASE_URL</span> (a PostgreSQL connection string) and run{" "}
            <span className="font-mono text-ink-2">bun run db:deploy</span> to add data sources, servers, targets and API
            tokens from the UI.
          </p>
        ) : (
          <p>
            Data sources, targets added through montic (served to Prometheus via http_sd) and API tokens are stored in
            Postgres via <span className="font-mono text-ink-2">DATABASE_URL</span>. Passwords and tokens are encrypted
            with <span className="font-mono text-ink-2">MONTIC_SECRET_KEY</span>; API tokens are kept only as hashes.
          </p>
        )}
      </div>
    </Panel>
  )
}

export function DataSourcesSettingsView() {
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-3 pt-3 pb-3 md:gap-4 md:px-4 md:pt-4 md:pb-4">
      <DataSourcesPanel />
      <DatabasePanel />
    </div>
  )
}
