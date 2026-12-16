"use client"

import * as React from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FilterDropdown, type DropdownOption } from "@/components/montic/filter-dropdown"
import { LabelsEditor } from "./labels-editor"
import type { FieldErrors, ServerForm } from "./validation"

const SCHEMES = [
  { value: "http", label: "http" },
  { value: "https", label: "https" },
]

export const INTERVALS = [
  { value: "15s", label: "15s" },
  { value: "30s", label: "30s" },
  { value: "1m", label: "1m" },
]

const input = "h-9 border-line-2 bg-surface-2 text-base text-ink placeholder:text-ink-4 md:text-[13px] dark:bg-surface-2"

type InputProps = { id: string; "aria-invalid"?: true; "aria-describedby"?: string }

function Field({
  id,
  label,
  error,
  className,
  children,
}: {
  id: string
  label: React.ReactNode
  error?: string
  className?: string
  children: (p: InputProps) => React.ReactNode
}) {
  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5 text-[12.5px] text-ink-2">
        {label}
      </Label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined })}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-[12px] text-red">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function StepDetails({
  form,
  errors,
  show,
  nameRef,
  onChange,
  onBlur,
  sources,
  endpointNotice,
  sourceReadOnly,
  intervals = INTERVALS,
}: {
  form: ServerForm
  errors: FieldErrors
  show: { name: boolean; host: boolean; port: boolean; labels: boolean }
  nameRef: React.RefObject<HTMLInputElement | null>
  onChange: (patch: Partial<ServerForm>) => void
  onBlur: (f: "name" | "host" | "port") => void
  sources: DropdownOption[]
  endpointNotice?: React.ReactNode
  sourceReadOnly?: boolean
  intervals?: DropdownOption[]
}) {
  return (
    <div className="flex flex-col gap-4">
      <Field id="node-name" label="Display name" error={show.name ? errors.name : undefined}>
        {(p) => (
          <Input
            {...p}
            ref={nameRef}
            value={form.name}
            onChange={(e) => onChange({ name: e.target.value })}
            onBlur={() => onBlur("name")}
            placeholder="prod-04"
            autoComplete="off"
            spellCheck={false}
            className={input}
          />
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-[96px_minmax(0,1fr)_110px]">
        <div>
          <span className="mb-1.5 block text-[12.5px] leading-none font-medium text-ink-2">Scheme</span>
          <FilterDropdown
            size="md"
            heading="Scheme"
            options={SCHEMES}
            value={form.scheme}
            onValueChange={(scheme) => onChange({ scheme: scheme as ServerForm["scheme"] })}
            mono
            className="h-9 w-full justify-between bg-surface-2"
          />
        </div>
        <Field id="node-host" label="Host / IP" error={show.host ? errors.host : undefined}>
          {(p) => (
            <Input
              {...p}
              value={form.host}
              onChange={(e) => onChange({ host: e.target.value })}
              onBlur={() => onBlur("host")}
              placeholder="10.0.1.14 or node.example.com"
              autoComplete="off"
              spellCheck={false}
              className={input + " font-mono"}
            />
          )}
        </Field>
        <Field
          id="node-port"
          label={
            <>
              Port <span className="font-normal text-ink-4">optional</span>
            </>
          }
          error={show.port ? errors.port : undefined}
        >
          {(p) => (
            <Input
              {...p}
              value={form.port}
              onChange={(e) => onChange({ port: e.target.value })}
              onBlur={() => onBlur("port")}
              placeholder={form.scheme === "https" ? "443" : "80"}
              inputMode="numeric"
              autoComplete="off"
              className={input + " font-mono"}
            />
          )}
        </Field>
      </div>
      {!form.port.trim() ? (
        <p className="-mt-2 text-[12px] text-ink-3">
          Without a port, Prometheus scrapes{" "}
          <span className="font-mono break-words text-ink-2">
            {form.scheme}://{form.host.trim() || "host"}/metrics
          </span>
          , for example through a reverse proxy.
        </p>
      ) : null}
      {endpointNotice}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-[12.5px] leading-none font-medium text-ink-2">Data source</span>
          {sourceReadOnly ? (
            <div
              className="flex h-9 items-center truncate rounded-[9px] border border-line-2 bg-surface-2 px-2.5 font-mono text-xs text-ink-3"
            >
              {sources.find((o) => o.value === form.source)?.label ?? form.source}
            </div>
          ) : sources.length ? (
            <FilterDropdown
              size="md"
              heading="Data source"
              options={sources}
              value={form.source}
              onValueChange={(source) => onChange({ source })}
              mono
              className="h-9 w-full justify-between bg-surface-2"
              menuClassName="min-w-[200px]"
            />
          ) : (
            <div className="flex h-9 items-center rounded-[9px] border border-line-2 bg-surface-2 px-2.5 font-mono text-xs text-ink-3">
              none yet
            </div>
          )}
        </div>
        <div>
          <span className="mb-1.5 block text-[12.5px] leading-none font-medium text-ink-2">Scrape interval</span>
          <FilterDropdown
            size="md"
            heading="Scrape interval"
            options={intervals}
            value={form.interval}
            onValueChange={(interval) => onChange({ interval })}
            mono
            className="h-9 w-full justify-between bg-surface-2"
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-[12.5px] leading-none font-medium text-ink-2">Labels</span>
        <LabelsEditor
          labels={form.labels}
          errors={show.labels ? errors.labels : undefined}
          onChange={(labels) => onChange({ labels })}
        />
      </div>
    </div>
  )
}
