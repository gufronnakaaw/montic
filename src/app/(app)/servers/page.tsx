import { Server } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { AddServerButton } from "@/components/servers/add-server/add-server-button"
import { ServersView } from "@/components/servers/servers-view"

export const metadata = { title: "Servers" }

export default function Page() {
  return (
    <>
      <Topbar title="Servers" icon={Server} actions={<AddServerButton />} />
      <ServersView />
    </>
  )
}
