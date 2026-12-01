import { Bell } from "lucide-react"

import { ComingSoon } from "@/components/montic/coming-soon"

export const metadata = { title: "Alerts" }

export default function AlertsPage() {
  return <ComingSoon title="Alerts" icon={Bell} note="Firing and pending alerts from Prometheus and Alertmanager." />
}
