import { Layers } from "lucide-react"

import { ComingSoon } from "@/components/montic/coming-soon"

export const metadata = { title: "Dashboards" }

export default function DashboardsPage() {
  return <ComingSoon title="Dashboards" icon={Layers} note="Build and save your own panel layouts from PromQL queries." />
}
