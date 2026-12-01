"use client"

import * as React from "react"
import { Check, Minus } from "lucide-react"

import { cn } from "@/lib/utils"
import { MCP_TOOLS, READ_TOOLS, RESOURCE_INFO, TOKEN_RESOURCES, type McpToolName } from "@/lib/tokens"

const ALL_TOOLS = MCP_TOOLS.map((t) => t.name)

const PRESETS: { label: string; value: McpToolName[] }[] = [
  { label: "Read-only", value: READ_TOOLS },
  { label: "All", value: ALL_TOOLS },
  { label: "None", value: [] },
]

function sameSet(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((x) => b.includes(x))
}

function CheckBox({
  checked,
  indeterminate,
  onChange,
  label,
  tone = "default",
}: {
  checked: boolean
  indeterminate?: boolean
  onChange: (checked: boolean) => void
  label: string
  tone?: "default" | "write"
}) {
  const ref = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (ref.current) ref.current.indeterminate = Boolean(indeterminate)
  }, [indeterminate])
  const on = checked || indeterminate
  return (
    <span className="relative grid size-4 shrink-0 place-items-center">
      <input
        ref={ref}
        type="checkbox"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 size-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none grid size-4 place-items-center rounded-[4px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
          !on && "border-[#444] bg-canvas",
          on && tone === "default" && "border-ink bg-ink text-canvas",
          on && tone === "write" && "border-yellow bg-yellow text-canvas",
        )}
      >
        {indeterminate ? (
          <Minus className="size-3" strokeWidth={3} />
        ) : checked ? (
          <Check className="size-3" strokeWidth={3} />
        ) : null}
      </span>
    </span>
  )
}

export function ToolPicker({
  value,
  onChange,
}: {
  value: readonly McpToolName[]
  onChange: (next: McpToolName[]) => void
}) {
  const set = (names: readonly McpToolName[], on: boolean) => {
    const next = on ? [...new Set([...value, ...names])] : value.filter((n) => !names.includes(n))
    onChange(ALL_TOOLS.filter((n) => next.includes(n)))
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-baseline gap-2">
          <span className="text-[12.5px] font-medium text-ink">Tools</span>
          <span className="font-mono text-[11px] text-ink-4">
            {value.length} of {ALL_TOOLS.length}
          </span>
        </span>
        <div className="flex items-center gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onChange(p.value)}
              aria-pressed={sameSet(value, p.value)}
              className={cn(
                "h-6 cursor-pointer rounded-md px-2 text-[11.5px] transition-colors",
                sameSet(value, p.value) ? "bg-surface-4 text-ink" : "text-ink-3 hover:bg-surface-3 hover:text-ink",
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-line-2">
        {TOKEN_RESOURCES.map((resource, i) => {
          const info = RESOURCE_INFO[resource]
          const tools = MCP_TOOLS.filter((t) => t.resource === resource)
          const names = tools.map((t) => t.name)
          const picked = names.filter((n) => value.includes(n)).length
          const all = picked === names.length
          return (
            <div key={resource} role="group" aria-label={info.label} className={cn(i > 0 && "border-t border-line-2")}>
              <label className="flex cursor-pointer items-center gap-3 bg-surface-2/60 px-3 py-2.5 transition-colors hover:bg-surface-3/60">
                <CheckBox
                  label={`All ${info.label} tools`}
                  checked={all}
                  indeterminate={picked > 0 && !all}
                  onChange={(on) => set(names, on)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] text-ink">{info.label}</span>
                  <span className="block truncate text-[11.5px] text-ink-3">{info.description}</span>
                </span>
                <span className={cn("font-mono text-[11px] tabular-nums", picked ? "text-ink-2" : "text-ink-4")}>
                  {picked}/{names.length}
                </span>
              </label>
              <ul>
                {tools.map((t) => {
                  const checked = value.includes(t.name)
                  const write = t.access === "write"
                  return (
                    <li key={t.name}>
                      <label className="flex cursor-pointer items-center gap-3 py-2 pr-3 pl-10 transition-colors hover:bg-surface-2/60">
                        <CheckBox
                          label={t.name}
                          checked={checked}
                          tone={write ? "write" : "default"}
                          onChange={(on) => set([t.name], on)}
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block font-mono text-[12px]",
                              checked ? (write ? "text-yellow" : "text-ink") : "text-ink-2",
                            )}
                          >
                            {t.name}
                          </span>
                          <span className="block truncate text-[11.5px] text-ink-4">{t.description}</span>
                        </span>
                        {write ? (
                          <span className="rounded-[5px] bg-yellow/10 px-1.5 py-px font-mono text-[10px] text-yellow">
                            writes
                          </span>
                        ) : null}
                      </label>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
      <p className="text-[11.5px] text-ink-4">
        Tools marked <span className="text-yellow/80">writes</span> change montic&apos;s configuration. Clients only see the
        tools you tick.
      </p>
    </div>
  )
}
