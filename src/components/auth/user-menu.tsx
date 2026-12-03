"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, LogOut } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { apiFetch, ApiError } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ConfirmDialog } from "@/components/data-sources/confirm-dialog"
import type { MeResponse } from "@/app/api/auth/me/route"

export function useCurrentUser() {
  const router = useRouter()
  const query = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiFetch<MeResponse>("/api/auth/me"),
    staleTime: 5 * 60_000,
    retry: false,
  })
  React.useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401) {
      router.replace(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
    }
  }, [query.error, router])
  return query.data?.user ?? null
}

export function useLogout() {
  const router = useRouter()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch("/api/auth/logout", { method: "POST" }),
    onSettled: () => {
      queryClient.clear()
      router.replace("/login")
    },
  })
}

export function LogoutButton({
  touch,
  side = "top",
  className,
}: {
  touch?: boolean
  side?: "top" | "right"
  className?: string
}) {
  const logout = useLogout()
  const [confirming, setConfirming] = React.useState(false)
  React.useLayoutEffect(() => () => setConfirming(false), [])
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="Sign out"
            onClick={() => setConfirming(true)}
            disabled={logout.isPending}
            className={cn(
              "grid shrink-0 cursor-pointer place-items-center rounded-md text-ink-3 transition-colors outline-none hover:bg-surface-3 hover:text-ink focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
              touch ? "size-9" : "size-7",
              className,
            )}
          >
            {logout.isPending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
          </button>
        </TooltipTrigger>
        <TooltipContent side={side} sideOffset={side === "right" ? 8 : 4}>
          Sign out
        </TooltipContent>
      </Tooltip>
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!logout.isPending) setConfirming(open)
        }}
        title="Sign out?"
        description="You'll need your username and password to sign in again."
        confirmLabel="Sign out"
        pending={logout.isPending}
        onConfirm={() => logout.mutate()}
      />
    </>
  )
}

export function UserFooter({ touch }: { touch?: boolean }) {
  const user = useCurrentUser()
  const name = user?.username ?? ""

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-linear-135 from-blue to-violet text-xs font-semibold text-white uppercase">
        {name.slice(0, 1) || "·"}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate text-[13px] text-[#e6e6e6]", !user && "text-ink-3")}>{name || "…"}</span>
        <span className="truncate font-mono text-[11px] text-ink-3">self-hosted · v{process.env.MONTIC_VERSION}</span>
      </span>
      <LogoutButton touch={touch} className="-mr-1" />
    </div>
  )
}
