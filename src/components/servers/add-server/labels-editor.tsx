"use client"

import { Plus, X } from "lucide-react"

import { Input } from "@/components/ui/input"
import type { LabelRow } from "./validation"

const MAX = 8
const field = "h-9 border-line-2 bg-surface-2 font-mono text-base text-ink md:text-[12.5px] dark:bg-surface-2"

export function LabelsEditor({
  labels,
  errors,
  onChange,
}: {
  labels: LabelRow[]
  errors?: Record<string, string>
  onChange: (next: LabelRow[]) => void
}) {
  const update = (id: string, patch: Partial<LabelRow>) =>
    onChange(labels.map((l) => (l.id === id ? { ...l, ...patch } : l)))

  return (
    <div className="flex flex-col gap-2">
      {labels.length === 0 ? (
        <p className="text-[12.5px] text-ink-3">No labels. Add one to group this server in queries.</p>
      ) : null}
      {labels.map((l, i) => {
        const err = errors?.[l.id]
        const errId = `label-err-${l.id}`
        return (
          <div key={l.id}>
            <div className="flex items-center gap-2">
              <Input
                value={l.key}
                onChange={(e) => update(l.id, { key: e.target.value })}
                placeholder="key"
                aria-label={`Label ${i + 1} key`}
                aria-invalid={err ? true : undefined}
                aria-describedby={err ? errId : undefined}
                autoComplete="off"
                spellCheck={false}
                className={field}
              />
              <span className="font-mono text-ink-4" aria-hidden="true">
                =
              </span>
              <Input
                value={l.value}
                onChange={(e) => update(l.id, { value: e.target.value })}
                placeholder="value"
                aria-label={`Label ${i + 1} value`}
                autoComplete="off"
                spellCheck={false}
                className={field}
              />
              <button
                type="button"
                aria-label={`Remove label ${l.key || i + 1}`}
                onClick={() => onChange(labels.filter((x) => x.id !== l.id))}
                className="grid size-9 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
            {err ? (
              <p id={errId} className="mt-1 text-[12px] text-red">
                {err}
              </p>
            ) : null}
          </div>
        )
      })}
      <button
        type="button"
        disabled={labels.length >= MAX}
        onClick={() => onChange([...labels, { id: crypto.randomUUID(), key: "", value: "" }])}
        className="inline-flex h-8 w-fit items-center gap-1.5 rounded-md border border-dashed border-line-2 px-2.5 text-[12.5px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
      >
        <Plus className="size-3.5" />
        Add label
      </button>
    </div>
  )
}
