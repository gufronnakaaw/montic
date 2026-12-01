import { Compass } from "lucide-react"

import { ComingSoon } from "@/components/montic/coming-soon"

export const metadata = { title: "Explore" }

export default function ExplorePage() {
  return <ComingSoon title="Explore" icon={Compass} note="Run ad-hoc PromQL queries and inspect raw series." />
}
