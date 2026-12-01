import { Suspense } from "react"
import { KeyRound } from "lucide-react"

import { Topbar } from "@/components/montic/topbar"
import { TokensView } from "@/components/tokens/tokens-view"

export const metadata = { title: "API tokens" }

export default function Page() {
  return (
    <>
      <Topbar title="API tokens" icon={KeyRound} />
      <Suspense fallback={null}>
        <TokensView />
      </Suspense>
    </>
  )
}
