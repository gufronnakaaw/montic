"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"

export function CodeBlock({ code, label, className }: { code: string; label: string; className?: string }) {
  const [copied, setCopied] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      toast("Copied")
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Could not copy to clipboard")
    }
  }

  return (
    <div className={cn("relative min-w-0 rounded-lg border border-line-2 bg-canvas", className)}>
      <pre className="max-h-64 overflow-auto p-3 pr-11 font-mono text-[12px] leading-relaxed text-ink-2">
        <code>{code}</code>
      </pre>
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-md border border-line-2 bg-surface-2 text-ink-3 transition-colors hover:bg-surface-4 hover:text-ink"
      >
        {copied ? <Check className="size-3.5 text-green" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
}
