import type { LucideIcon } from "lucide-react"

import { Topbar } from "./topbar"

export function ComingSoon({ title, icon: Icon, note }: { title: string; icon: LucideIcon; note: string }) {
  return (
    <div className="flex min-h-full flex-col">
      <Topbar title={title} icon={Icon} />
      <div className="grid flex-1 place-items-center p-8 pb-[calc(2rem+8dvh)]">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line-2 bg-surface-2 text-ink-2">
            <Icon className="size-5" />
          </span>
          <h1 className="text-base text-ink">{title} is coming soon</h1>
          <p className="text-[13px] leading-5 text-ink-3">{note}</p>
        </div>
      </div>
    </div>
  )
}
