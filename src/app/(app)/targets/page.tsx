import { Target } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { AddTargetButton } from "@/components/targets/add-target/add-target-button"
import { TargetsView } from "@/components/targets/targets-view"

export const metadata = { title: "Scrape targets" }

export default function Page() {
  return (
    <>
      <Topbar title="Scrape targets" icon={Target} actions={<AddTargetButton />} />
      <TargetsView />
    </>
  )
}
