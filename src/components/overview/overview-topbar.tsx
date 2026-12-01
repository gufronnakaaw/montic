"use client"

import * as React from "react"
import { Server } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { useOverviewData } from "./use-overview"

function OverviewTitle() {
  const { data } = useOverviewData()
  return <Topbar title={(data?.instance_found && data.nodename) || "Overview"} icon={Server} />
}

export function OverviewTopbar() {
  return (
    <React.Suspense fallback={<Topbar title="Overview" icon={Server} />}>
      <OverviewTitle />
    </React.Suspense>
  )
}
