import { Suspense } from "react"
import { Compass } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { Skeleton } from "@/components/montic/states"
import { ExploreView } from "@/components/explore/explore-view"

export const metadata = { title: "Explore" }

function ExploreFallback() {
  return (
    <div className="flex flex-col gap-3 p-3 md:gap-4 md:p-4">
      <Skeleton className="h-[108px] w-full rounded-xl" />
      <Skeleton className="h-[320px] w-full rounded-xl" />
    </div>
  )
}

export default function Page() {
  return (
    <>
      <Topbar title="Explore" icon={Compass} />
      <Suspense fallback={<ExploreFallback />}>
        <ExploreView />
      </Suspense>
    </>
  )
}
