"use client"

import * as React from "react"

const KEY = "montic:explore:history"
const MAX = 15
const EMPTY: HistoryEntry[] = []

export type HistoryEntry = { q: string; at: number }

const listeners = new Set<() => void>()
let cache: { raw: string | null; list: HistoryEntry[] } = { raw: null, list: EMPTY }

function read(): HistoryEntry[] {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(KEY)
  } catch {
    return EMPTY
  }
  if (raw === cache.raw) return cache.list
  let list = EMPTY
  try {
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    if (Array.isArray(parsed)) list = parsed.filter((e): e is HistoryEntry => typeof e?.q === "string" && typeof e?.at === "number")
  } catch {}
  cache = { raw, list }
  return list
}

function write(list: HistoryEntry[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list))
  } catch {}
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHistory() {
  return React.useSyncExternalStore(subscribe, read, () => EMPTY)
}

export function rememberQuery(q: string) {
  const query = q.trim()
  if (!query) return
  write([{ q: query, at: Date.now() }, ...read().filter((e) => e.q !== query)].slice(0, MAX))
}

export function clearHistory() {
  write([])
}
