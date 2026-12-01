"use client"

import * as React from "react"

import type { DataSource } from "./api"

export type DataSourceDialogState = { kind: "edit"; ds: DataSource } | { kind: "delete"; ds: DataSource } | null

let state: DataSourceDialogState = null
const listeners = new Set<() => void>()

export function openDataSourceDialog(next: DataSourceDialogState) {
  state = next
  listeners.forEach((l) => l())
}

export function closeDataSourceDialog() {
  openDataSourceDialog(null)
}

let addOpener: (() => void) | null = null

export function registerAddDataSourceOpener(fn: (() => void) | null) {
  addOpener = fn
}

export function openAddDataSource() {
  if (addOpener) addOpener()
  else {
    const url = new URL(window.location.href)
    url.searchParams.set("add", "datasource")
    window.history.pushState(null, "", url)
  }
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useDataSourceDialog() {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  )
}
