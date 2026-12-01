"use client"

import * as React from "react"

import { useDataSources } from "@/components/data-sources/api"

const STORAGE_KEY = "montic:ds"
const listeners = new Set<() => void>()

function read(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? ""
  } catch {
    return ""
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function setSelectedDataSource(id: string) {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {}
  for (const l of listeners) l()
}

export function useSelectedDataSource(): string {
  return React.useSyncExternalStore(subscribe, read, () => "")
}

export function useDataSourceSelection(): string {
  const stored = useSelectedDataSource()
  const { data } = useDataSources()
  if (!stored || !data) return stored
  return data.data_sources.some((d) => d.id === stored && d.kind === "prometheus") ? stored : ""
}
