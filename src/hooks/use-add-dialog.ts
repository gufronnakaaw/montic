"use client"

import * as React from "react"
import { useQueryStates } from "nuqs"

import type { addDialogParser } from "@/lib/search-params"

export function useAddDialog<T extends string>(
  parsers: { add: ReturnType<typeof addDialogParser<T>> },
  value: T,
) {
  const [{ add }, setParams] = useQueryStates(parsers)
  const pushed = React.useRef(false)

  const setOpen = React.useCallback(
    (open: boolean) => {
      if (open) {
        pushed.current = true
        void setParams({ add: value })
      } else if (pushed.current) {
        pushed.current = false
        window.history.back()
      } else {
        void setParams({ add: null }, { history: "replace" })
      }
    },
    [setParams, value],
  )

  return [add === value, setOpen] as const
}
