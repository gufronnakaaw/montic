"use client"

import * as React from "react"
import { useQueryStates } from "nuqs"

import { dataSourceLinkParams, filterOptions } from "@/lib/search-params"
import { setSelectedDataSource } from "@/hooks/use-data-source-selection"

export function DataSourceLinkSync() {
  const [{ ds }, setParams] = useQueryStates(dataSourceLinkParams, filterOptions)

  React.useEffect(() => {
    if (!ds) return
    setSelectedDataSource(ds)
    void setParams({ ds: null })
  }, [ds, setParams])

  return null
}
