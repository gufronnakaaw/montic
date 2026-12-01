import { Suspense } from "react"
import { redirect } from "next/navigation"
import { connection } from "next/server"

import { isDatabaseConfigured } from "@/lib/db"
import { getCurrentUser, hasUsers } from "@/lib/server/auth"
import { AuthCardSkeleton, AuthHeroScreen, GLASS_CARD } from "@/components/auth/auth-card"
import { LoginForm } from "@/components/auth/login-form"

export const metadata = { title: "Sign in" }

function safeNext(value: string | string[] | undefined) {
  const v = Array.isArray(value) ? value[0] : value
  return v && v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : "/"
}

export default function Page({ searchParams }: PageProps<"/login">) {
  return (
    <AuthHeroScreen>
      <Suspense fallback={<AuthCardSkeleton className={GLASS_CARD} />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </AuthHeroScreen>
  )
}

async function LoginGate({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  await connection()
  const next = safeNext((await searchParams).next)

  if (!isDatabaseConfigured() || !(await hasUsers())) redirect("/setup")
  if (await getCurrentUser()) redirect(next)

  return <LoginForm next={next} />
}
