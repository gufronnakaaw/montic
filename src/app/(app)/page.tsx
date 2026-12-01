import { Suspense } from "react"

import { OverviewDashboard, OverviewSkeleton } from "@/components/overview/overview-dashboard"
import { OverviewFilters } from "@/components/overview/overview-filters"
import { OverviewTopbar } from "@/components/overview/overview-topbar"

export const metadata = { title: { absolute: "Overview · montic" } }

export default function Page() {
  return (
    <>
      <OverviewTopbar />
      <OverviewFilters />
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewDashboard />
      </Suspense>
    </>
  )
}
