"use client"

import * as React from "react"

export type ServerChange = "removing" | "updating"

export type PendingServer = { change: ServerChange; since: number }

const GIVE_UP_MS = 5 * 60_000
const EMPTY = new Map<string, PendingServer>()

let marks = EMPTY
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()

const id = (ds: string, key: string) => `${ds}\n${key}`

function commit(next: Map<string, PendingServer>) {
  marks = next.size ? next : EMPTY
  for (const l of listeners) l()
}

export function unmarkServer(ds: string, key: string) {
  const k = id(ds, key)
  clearTimeout(timers.get(k))
  timers.delete(k)
  if (!marks.has(k)) return
  const next = new Map(marks)
  next.delete(k)
  commit(next)
}

export function markServer(ds: string, key: string, change: ServerChange) {
  const k = id(ds, key)
  clearTimeout(timers.get(k))
  timers.set(k, setTimeout(() => unmarkServer(ds, key), GIVE_UP_MS))
  commit(new Map(marks).set(k, { change, since: Date.now() }))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function usePendingServers(ds: string) {
  const all = React.useSyncExternalStore(
    subscribe,
    () => marks,
    () => EMPTY,
  )
  return React.useMemo(() => {
    const prefix = `${ds}\n`
    const own = new Map<string, PendingServer>()
    for (const [k, v] of all) if (k.startsWith(prefix)) own.set(k.slice(prefix.length), v)
    return own
  }, [all, ds])
}
