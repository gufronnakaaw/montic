import Image from "next/image"
import { AlertTriangle } from "lucide-react"

import { cn } from "@/lib/utils"
import { MonticLogo } from "@/components/montic/logo"

export function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-dvh overflow-y-auto overscroll-contain">
      <div className="flex min-h-full flex-col items-center px-4 py-10 sm:justify-center sm:py-16">
        <div className="w-full max-w-[520px]">
          <div className="mb-7 flex items-center justify-center gap-2.5">
            <MonticLogo size={26} />
            <span className="font-brand text-lg font-semibold tracking-tight text-ink">montic</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}

export function AuthHeroScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-dvh overflow-y-auto overscroll-contain bg-[#050505]">
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <Image
          src="/montic-background.webp"
          alt=""
          fill
          unoptimized
          preload
          sizes="100vw"
          className="object-cover object-[72%_100%] select-none"
        />
        <div className="absolute inset-0 bg-linear-to-b from-black/30 via-transparent to-black/40 lg:bg-linear-to-r lg:from-black/75 lg:via-black/25 lg:to-transparent" />
      </div>
      <div className="relative flex min-h-full flex-col px-4 py-10 sm:py-16 lg:justify-center lg:px-[8vw]">
        <div className="mx-auto w-full max-w-[400px] lg:mx-0">
          <div className="mb-8 flex items-center gap-2.5 max-lg:justify-center">
            <MonticLogo size={28} />
            <span className="font-brand text-xl font-semibold tracking-tight text-ink">montic</span>
          </div>
          {children}
          <p className="mt-6 font-mono text-[11px] text-ink-4 max-lg:text-center">
            Self-hosted monitoring for Prometheus
          </p>
        </div>
      </div>
    </div>
  )
}

export function AuthCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-xl border montic-elevated text-ink", className)}>{children}</div>
}

export const GLASS_CARD = "bg-[#141414]/80! backdrop-blur-xl"

export function AuthCardSkeleton({ className }: { className?: string }) {
  return (
    <AuthCard className={cn("p-6", className)}>
      <div className="h-4 w-32 animate-pulse rounded bg-surface-3" />
      <div className="mt-3 h-3 w-56 animate-pulse rounded bg-surface-3" />
      <div className="mt-6 space-y-3">
        <div className="h-9 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-9 animate-pulse rounded-lg bg-surface-2" />
        <div className="h-9 animate-pulse rounded-lg bg-surface-3" />
      </div>
    </AuthCard>
  )
}

export function ConfigProblem({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <AuthCard className="p-6">
      <div className="flex gap-3">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-yellow" />
        <div className="min-w-0 text-[13px] text-ink-2">
          <h1 className="text-[15px] font-medium text-ink">{title}</h1>
          <div className="mt-2 space-y-2 [&_code]:rounded [&_code]:bg-surface-3 [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[12px] [&_code]:text-ink">
            {children}
          </div>
        </div>
      </div>
    </AuthCard>
  )
}
