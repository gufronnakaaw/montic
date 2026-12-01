"use client"

import * as React from "react"
import { Copy, Plus, X } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { GhostIconButton } from "@/components/montic/controls"
import { labelKeyError } from "./data"

export const inputCls =
  "h-9 rounded-lg border-line-2 bg-surface-2 px-2.5 text-[13px] text-ink placeholder:text-ink-4 md:text-[13px] dark:bg-surface-2"

export function FieldLabel({ htmlFor, children, hint }: { htmlFor?: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-[12.5px] font-medium text-ink">
        {children}
      </label>
      {hint ? <span className="text-[11.5px] text-ink-3">{hint}</span> : null}
    </div>
  )
}

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-[12px] text-red">
      {children}
    </p>
  )
}

export function ChipInput({
  id,
  chips,
  draft,
  onDraft,
  onCommit,
  onRemove,
  error,
  errorId,
  placeholder,
  inputRef,
}: {
  id: string
  chips: string[]
  draft: string
  onDraft: (v: string) => void
  onCommit: (raw: string) => void
  onRemove: (chip: string) => void
  error?: string | null
  errorId: string
  placeholder: string
  inputRef: React.RefObject<HTMLInputElement | null>
}) {
  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className={cn(
        "flex min-h-9 cursor-text flex-wrap items-center gap-1.5 rounded-lg border bg-surface-2 p-1.5 transition-colors focus-within:border-[#3a3a3a]",
        error ? "border-red/60" : "border-line-2",
      )}
    >
      {chips.map((c) => (
        <span
          key={c}
          className="inline-flex h-6 max-w-full items-center gap-1 rounded-md border border-line-2 bg-surface-4 pr-0.5 pl-2 font-mono text-[12px] text-ink"
        >
          <span className="truncate">{c}</span>
          <button
            type="button"
            aria-label={`Remove ${c}`}
            onClick={(e) => {
              e.stopPropagation()
              onRemove(c)
              inputRef.current?.focus()
            }}
            className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-ink-3 hover:bg-surface-3 hover:text-ink"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        id={id}
        ref={inputRef}
        value={draft}
        onChange={(e) => {
          const v = e.target.value
          if (v.endsWith(",")) onCommit(v)
          else onDraft(v)
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            if (draft.trim()) onCommit(draft)
          } else if (e.key === "Backspace" && !draft && chips.length) {
            onRemove(chips[chips.length - 1])
          }
        }}
        onPaste={(e) => {
          const t = e.clipboardData.getData("text")
          if (/[\s,]/.test(t.trim())) {
            e.preventDefault()
            onCommit(t)
          }
        }}
        onBlur={() => {
          if (draft.trim()) onCommit(draft)
        }}
        placeholder={chips.length ? "Add another…" : placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        autoComplete="off"
        spellCheck={false}
        className="h-6 min-w-32 flex-1 bg-transparent px-1 font-mono text-[12.5px] text-ink outline-none placeholder:text-ink-4"
      />
    </div>
  )
}

export type LabelRow = { id: number; key: string; value: string }

export function LabelsEditor({ rows, onChange }: { rows: LabelRow[]; onChange: (rows: LabelRow[]) => void }) {
  const nextId = React.useRef(100)
  const patch = (id: number, p: Partial<LabelRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r, i) => {
        const dup = r.key && rows.some((o) => o.id !== r.id && o.key === r.key)
        const err = labelKeyError(r.key) ?? (dup ? "Duplicate key." : null)
        const eid = `label-err-${r.id}`
        return (
          <div key={r.id}>
            <div className="flex items-center gap-1.5">
              <Input
                aria-label={`Label ${i + 1} key`}
                value={r.key}
                onChange={(e) => patch(r.id, { key: e.target.value })}
                placeholder="key"
                aria-invalid={!!err}
                aria-describedby={err ? eid : undefined}
                spellCheck={false}
                className={cn(inputCls, "min-w-0 flex-1 font-mono text-[12.5px] md:text-[12.5px]", err && "border-red/60")}
              />
              <span className="font-mono text-ink-4">=</span>
              <Input
                aria-label={`Label ${i + 1} value`}
                value={r.value}
                onChange={(e) => patch(r.id, { value: e.target.value })}
                placeholder="value"
                spellCheck={false}
                className={cn(inputCls, "min-w-0 flex-1 font-mono text-[12.5px] md:text-[12.5px]")}
              />
              <GhostIconButton label={`Remove label ${i + 1}`} onClick={() => onChange(rows.filter((o) => o.id !== r.id))} className="size-9 shrink-0">
                <X />
              </GhostIconButton>
            </div>
            <FieldError id={eid}>{err}</FieldError>
          </div>
        )
      })}
      <button
        type="button"
        onClick={() => onChange([...rows, { id: nextId.current++, key: "", value: "" }])}
        className="inline-flex h-7 w-fit items-center gap-1.5 rounded-md px-1.5 text-[12.5px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"
      >
        <Plus className="size-3.5" />
        Add label
      </button>
    </div>
  )
}

export function CodeBlock({ code, label }: { code: string; label: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      toast("Copied")
    } catch {
      toast.error("Could not copy")
    }
  }
  return (
    <div className="relative min-w-0 rounded-lg border border-line-2 bg-canvas">
      <GhostIconButton label={`Copy ${label}`} onClick={copy} className="absolute top-1.5 right-1.5 bg-canvas/80">
        <Copy />
      </GhostIconButton>
      <pre
        tabIndex={0}
        aria-label={label}
        className="max-h-80 overflow-auto p-3 pr-10 font-mono text-[12px] leading-relaxed text-[#cfcfcf] outline-none focus-visible:ring-2 focus-visible:ring-ring md:max-h-none"
      >
        {code}
      </pre>
    </div>
  )
}

export const switchCls = cn(
  "px-px data-[size=default]:h-5 data-[size=default]:w-9",
  "data-checked:bg-green data-unchecked:bg-[#3a3a3a] dark:data-unchecked:bg-[#3a3a3a]",
  "focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring",
  "[&>span[data-slot]]:bg-white [&>span[data-state=checked]]:translate-x-4",
)
