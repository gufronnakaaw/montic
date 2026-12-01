"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Database, FileText, Loader2, Server, Target, TriangleAlert } from "lucide-react"

import type { SearchItem, SearchResponse } from "@/app/api/search/route"
import { apiFetch, qs } from "@/lib/api-client"
import { useLiveSettings } from "@/hooks/use-live-settings"
import { setSelectedDataSource } from "@/hooks/use-data-source-selection"
import { CommandDialog, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

const GROUPS = [
  { key: "pages", label: "Pages", icon: FileText },
  { key: "servers", label: "Servers", icon: Server },
  { key: "targets", label: "Scrape targets", icon: Target },
  { key: "data_sources", label: "Data sources", icon: Database },
] as const

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter()
  const { ds } = useLiveSettings()
  const [input, setInput] = React.useState("")
  const q = useDebounced(input.trim(), 200)

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["search", ds, q],
    queryFn: ({ signal }) => apiFetch<SearchResponse>(`/api/search${qs({ q, ds })}`, { signal }),
    enabled: open,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })

  function go(item: SearchItem) {
    setInput("")
    onOpenChange(false)
    if (item.href.startsWith("?")) {
      setSelectedDataSource(new URLSearchParams(item.href.slice(1)).get("ds") ?? "")
    } else {
      router.push(item.href)
    }
  }

  const total = data ? GROUPS.reduce((n, g) => n + data[g.key].length, 0) : 0
  const pending = isFetching || input.trim() !== q

  return (
    <CommandDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setInput("")
        onOpenChange(o)
      }} shouldFilter={false}>
      <CommandInput value={input} onValueChange={setInput} placeholder="Search pages, servers, targets, data sources…" />
      <CommandList>
        {isError ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-red">
            <TriangleAlert className="size-4 shrink-0" />
            {error instanceof Error ? error.message : "Search failed"}
          </div>
        ) : !data ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-ink-3">
            <Loader2 className="size-4 animate-spin" />
            Searching…
          </div>
        ) : total === 0 && !pending ? (
          <div className="py-6 text-center text-sm text-ink-3">No results</div>
        ) : (
          GROUPS.map(({ key, label, icon: Icon }) =>
            data[key].length ? (
              <CommandGroup key={key} heading={label}>
                {data[key].map((item) => (
                  <CommandItem key={item.id} value={`${key}:${item.id}`} onSelect={() => go(item)}>
                    <Icon className="text-ink-2" />
                    <span className="truncate">{item.label}</span>
                    {item.description ? (
                      <span className="ml-auto truncate pl-3 font-mono text-[11px] text-ink-3">{item.description}</span>
                    ) : null}
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null,
          )
        )}
        {data && pending && !isError ? (
          <div className="flex items-center gap-2 px-4 py-2 text-xs text-ink-3">
            <Loader2 className="size-3 animate-spin" />
            Searching…
          </div>
        ) : null}
      </CommandList>
    </CommandDialog>
  )
}
