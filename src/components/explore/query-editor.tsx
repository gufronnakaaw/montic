"use client"

import * as React from "react"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import type { MetricInfo, MetricType } from "@/lib/explore"
import { PROMQL_AGGREGATIONS, PROMQL_FUNCTIONS, tokenize, wordAt, type TokenKind } from "./promql"

const TOKEN_CLASS: Record<TokenKind, string> = {
  string: "text-green-2",
  duration: "text-yellow",
  number: "text-[#fb923c]",
  function: "text-blue",
  keyword: "text-violet",
  label: "text-ink-2",
  metric: "text-ink",
  punct: "text-ink-3",
  space: "",
}

const TYPE_DOT: Record<MetricType | "function", string> = {
  counter: "bg-blue",
  gauge: "bg-green",
  histogram: "bg-violet",
  summary: "bg-yellow",
  unknown: "bg-ink-4",
  function: "bg-pink",
}

type Suggestion = { name: string; kind: MetricType | "function"; help: string }

const FUNCTION_SUGGESTIONS: Suggestion[] = [...PROMQL_AGGREGATIONS, ...PROMQL_FUNCTIONS].map((name) => ({
  name,
  kind: "function",
  help: PROMQL_AGGREGATIONS.includes(name as (typeof PROMQL_AGGREGATIONS)[number]) ? "aggregation" : "function",
}))

const MAX_SUGGESTIONS = 8
const LINE_H = 22
const PAD_X = 14
const PAD_Y = 11
const CHAR_W = 8.1

const EDITOR_TEXT = "pl-3.5 pr-10 py-[11px] font-mono text-[13.5px] leading-[22px] tracking-normal whitespace-pre-wrap break-all"

function suggest(word: string, metrics: MetricInfo[]): Suggestion[] {
  const w = word.toLowerCase()
  const pool: Suggestion[] = [...FUNCTION_SUGGESTIONS, ...metrics.map((m) => ({ name: m.name, kind: m.type, help: m.help }))]
  const prefix: Suggestion[] = []
  const inner: Suggestion[] = []
  for (const s of pool) {
    const n = s.name.toLowerCase()
    if (n === w) continue
    if (n.startsWith(w)) prefix.push(s)
    else if (w.length >= 3 && n.includes(w)) inner.push(s)
    if (prefix.length >= MAX_SUGGESTIONS) break
  }
  return [...prefix, ...inner].slice(0, MAX_SUGGESTIONS)
}

function Highlighted({ value }: { value: string }) {
  const tokens = React.useMemo(() => tokenize(value), [value])
  return (
    <>
      {tokens.map((t, i) => (
        <span key={i} className={TOKEN_CLASS[t.kind]}>
          {t.text}
        </span>
      ))}
    </>
  )
}

export function QueryEditor({
  value,
  onChange,
  onRun,
  onClear,
  metrics,
  autoFocus,
  inputRef,
}: {
  value: string
  onChange: (v: string) => void
  onRun: () => void
  onClear?: () => void
  metrics: MetricInfo[]
  autoFocus?: boolean
  inputRef?: React.RefObject<HTMLTextAreaElement | null>
}) {
  const ownRef = React.useRef<HTMLTextAreaElement>(null)
  const ref = inputRef ?? ownRef
  const preRef = React.useRef<HTMLPreElement>(null)
  const [caret, setCaret] = React.useState(value.length)
  const [open, setOpen] = React.useState(false)
  const [active, setActive] = React.useState(0)

  const word = React.useMemo(() => (open ? wordAt(value, caret) : null), [open, value, caret])
  const items = React.useMemo(() => (word ? suggest(word.word, metrics) : []), [word, metrics])
  const shown = open && items.length > 0
  const current = items[Math.min(active, items.length - 1)]

  const [width, setWidth] = React.useState(600)
  const placeholder = width < 520 ? "PromQL query, e.g. up" : "Enter a PromQL query, e.g. up or rate(node_cpu_seconds_total[5m])"

  React.useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "0px"
    el.style.height = `${el.scrollHeight}px`
  }, [ref, value, placeholder])

  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  const position = React.useMemo(() => {
    if (!word) return { top: 0, left: 0 }
    const lines = value.slice(0, word.start).split("\n")
    const perLine = Math.max(1, Math.floor((width - PAD_X - 40) / CHAR_W))
    let row = 0
    for (const l of lines.slice(0, -1)) row += Math.max(1, Math.ceil(l.length / perLine))
    const col = lines[lines.length - 1].length
    row += Math.floor(col / perLine)
    return {
      top: PAD_Y + (row + 1) * LINE_H + 6,
      left: Math.min(PAD_X + (col % perLine) * CHAR_W - 10, Math.max(0, width - 460)),
    }
  }, [word, value, width])

  const syncCaret = () => {
    const el = ref.current
    if (el) setCaret(el.selectionStart)
  }

  const accept = (s: Suggestion) => {
    if (!word) return
    const fn = s.kind === "function" && value[word.end] !== "("
    const insert = s.name + (fn ? "(" : "")
    const next = value.slice(0, word.start) + insert + value.slice(word.end)
    const pos = word.start + insert.length
    onChange(next)
    setOpen(false)
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(pos, pos)
      setCaret(pos)
    })
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (shown) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        const d = e.key === "ArrowDown" ? 1 : -1
        setActive((i) => (i + d + items.length) % items.length)
        return
      }
      if ((e.key === "Tab" || (e.key === "Enter" && !e.ctrlKey && !e.metaKey)) && current) {
        e.preventDefault()
        accept(current)
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setOpen(false)
        return
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      setOpen(false)
      onRun()
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <div className="relative rounded-[10px] border border-line-2 bg-canvas transition-colors focus-within:border-[#3d3d3d]">
        <pre
          ref={preRef}
          aria-hidden
          className={cn(EDITOR_TEXT, "pointer-events-none absolute inset-0 m-0 overflow-hidden text-ink")}
        >
          <Highlighted value={value} />
          {"\n"}
        </pre>
        <textarea
          ref={ref}
          value={value}
          rows={1}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          autoFocus={autoFocus}
          aria-label="PromQL query"
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value)
            setCaret(e.target.selectionStart)
            setActive(0)
            setOpen(true)
          }}
          onKeyDown={onKeyDown}
          onKeyUp={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") syncCaret()
          }}
          onClick={() => {
            syncCaret()
            setOpen(false)
          }}
          onBlur={() => setOpen(false)}
          onScroll={(e) => {
            if (preRef.current) preRef.current.scrollTop = e.currentTarget.scrollTop
          }}
          className={cn(
            EDITOR_TEXT,
            "relative block max-h-60 min-h-11 w-full resize-none overflow-y-auto bg-transparent text-transparent caret-ink outline-none placeholder:text-ink-4 selection:bg-blue/30 selection:text-transparent",
          )}
        />
        {value ? (
          <button
            type="button"
            aria-label="Clear query"
            title="Clear"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange("")
              setOpen(false)
              setCaret(0)
              ref.current?.focus()
              onClear?.()
            }}
            className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-md text-ink-4 transition-colors hover:bg-surface-3 hover:text-ink"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
      </div>

      {shown ? (
        <div
          role="listbox"
          aria-label="Suggestions"
          className="absolute z-30 w-[460px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-[#2e2e2e] bg-[#1a1a1a] shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
          style={{ top: position.top, left: position.left }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="p-1">
            {items.map((s, i) => {
              const at = s.name.toLowerCase().indexOf(word!.word.toLowerCase())
              return (
                <button
                  key={`${s.kind}-${s.name}`}
                  type="button"
                  role="option"
                  aria-selected={s === current}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => accept(s)}
                  className={cn(
                    "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-left font-mono text-[12.5px]",
                    s === current ? "bg-surface-4 text-ink" : "text-ink-2",
                  )}
                >
                  <span className={cn("size-1.5 shrink-0 rounded-full", TYPE_DOT[s.kind])} />
                  <span className="min-w-0 flex-1 truncate">
                    {at >= 0 ? (
                      <>
                        {s.name.slice(0, at)}
                        <span className="text-ink">{s.name.slice(at, at + word!.word.length)}</span>
                        <span className="text-ink-3">{s.name.slice(at + word!.word.length)}</span>
                      </>
                    ) : (
                      s.name
                    )}
                  </span>
                  <span className="shrink-0 text-[11px] text-ink-4">{s.kind}</span>
                </button>
              )
            })}
          </div>
          <div className="border-t border-[#262626] px-3 py-2">
            {current?.help && current.kind !== "function" ? (
              <p className="truncate text-[12px] text-ink-2">{current.help}</p>
            ) : null}
            <p className="font-mono text-[10.5px] text-ink-4">↑↓ to move · Tab to accept · Esc to close</p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
