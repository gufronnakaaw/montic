"use client"

import Link from "next/link"
import { Compass, Copy, Ellipsis } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

async function copyQuery(query: string) {
  try {
    await navigator.clipboard.writeText(query)
    toast.success("Query copied")
  } catch {
    toast.error("Couldn't copy to the clipboard")
  }
}

export function PanelMenu({ query, className }: { query: string; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Panel options"
          className={cn(
            "grid size-7 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-surface-3 aria-expanded:text-ink [&_svg]:size-4",
            className,
          )}
        >
          <Ellipsis />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-[11px] font-normal text-ink-3">PromQL</DropdownMenuLabel>
        <pre className="mx-2 mb-1.5 max-h-28 overflow-auto rounded-md bg-surface-2 px-2 py-1.5 font-mono text-[11px] leading-4 break-all whitespace-pre-wrap text-ink-2">
          {query}
        </pre>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={`/explore?q=${encodeURIComponent(query)}`}>
            <Compass /> Open in Explore
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copyQuery(query)}>
          <Copy /> Copy query
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
