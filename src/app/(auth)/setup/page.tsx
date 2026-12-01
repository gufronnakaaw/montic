import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { isDatabaseConfigured } from "@/lib/db"
import { hasUsers } from "@/lib/server/auth"
import { listDataSources } from "@/lib/server/data-sources"
import { isSessionSecretConfigured } from "@/lib/session"
import { AuthCardSkeleton, AuthScreen, ConfigProblem } from "@/components/auth/auth-card"
import { SetupWizard } from "@/components/auth/setup-wizard"

export const metadata = { title: "Set up" }

export default function Page() {
  return (
    <AuthScreen>
      <Suspense fallback={<AuthCardSkeleton />}>
        <SetupGate />
      </Suspense>
    </AuthScreen>
  )
}

async function SetupGate() {
  await connection()

  if (!isDatabaseConfigured()) {
    return (
      <ConfigProblem title="Database not configured">
        <p>
          montic stores your account and data sources in PostgreSQL. Set <code>DATABASE_URL</code> in <code>.env</code>{" "}
          (see <code>.env.example</code>) and restart.
        </p>
      </ConfigProblem>
    )
  }

  if (!isSessionSecretConfigured()) {
    return (
      <ConfigProblem title="Secret key not configured">
        <p>
          Set <code>MONTIC_SECRET_KEY</code> in <code>.env</code> and restart. It signs sign-in sessions and encrypts
          data source credentials. Generate one with:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-surface-2 p-2.5 font-mono text-[11.5px] text-ink">
          node -e &quot;console.log(require(&apos;crypto&apos;).randomBytes(32).toString(&apos;base64&apos;))&quot;
        </pre>
      </ConfigProblem>
    )
  }

  if (await hasUsers()) redirect("/login")

  const sources = await listDataSources()
  return <SetupWizard existing={sources.filter((s) => s.kind === "prometheus").map((s) => ({ name: s.name, url: s.url }))} />
}
