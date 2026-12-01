"use client"

import * as React from "react"

import { globalDefaults, refreshIntervals, type RefreshInterval } from "@/lib/search-params"

const STORAGE_KEY = "montic:refresh"
const listeners = new Set<() => void>()

function isInterval(value: unknown): value is RefreshInterval {
  return typeof value === "string" && (refreshIntervals as readonly string[]).includes(value)
}

function read(): RefreshInterval {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return isInterval(stored) ? stored : globalDefaults.refresh
  } catch {
    return globalDefaults.refresh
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

export function setRefreshInterval(value: RefreshInterval) {
  try {
    if (value === globalDefaults.refresh) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, value)
  } catch {}
  for (const l of listeners) l()
}

export function useRefreshInterval(): RefreshInterval {
  return React.useSyncExternalStore(subscribe, read, () => globalDefaults.refresh)
}
