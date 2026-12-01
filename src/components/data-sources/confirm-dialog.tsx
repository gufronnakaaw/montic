"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog"

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  pending,
  error,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel: string
  destructive?: boolean
  pending?: boolean
  error?: string | null
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl border montic-elevated p-5 text-ink outline-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
          )}
        >
          <div>
            <DialogTitle className="text-[15px] font-medium text-ink">{title}</DialogTitle>
            <DialogDescription asChild>
              <div className="mt-1.5 text-[13px] leading-5 text-ink-3">{description}</div>
            </DialogDescription>
          </div>
          {error ? (
            <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-2.5 text-[12.5px] text-red">
              {error}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <DialogPrimitive.Close className="inline-flex h-9 cursor-pointer items-center rounded-[9px] px-3 text-[13px] text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink md:h-8">
              Cancel
            </DialogPrimitive.Close>
            <button
              type="button"
              onClick={onConfirm}
              disabled={pending}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] px-3.5 text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 md:h-8",
                destructive ? "bg-red/90 text-white hover:bg-red" : "bg-[#ededed] text-[#111] hover:bg-white",
              )}
            >
              {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {confirmLabel}
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  )
}
