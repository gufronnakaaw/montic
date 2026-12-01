import { Database } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { DataSourcesSettingsView } from "@/components/settings/settings-view"

export const metadata = { title: "Data sources" }

export default function Page() {
  return (
    <>
      <Topbar title="Data sources" icon={Database} />
      <DataSourcesSettingsView />
    </>
  )
}
