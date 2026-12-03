"use client"

import * as React from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { FieldLabel, inputCls } from "@/components/targets/add-target/primitives"
import { errorMessage } from "@/components/data-sources/api"
import { AuthCard, GLASS_CARD } from "./auth-card"

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const usernameRef = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => usernameRef.current?.focus(), [])

  const login = useMutation({
    mutationFn: () =>
      apiFetch("/api/auth/login", { method: "POST", body: JSON.stringify({ username: username.trim(), password }) }),
    onSuccess: () => {
      queryClient.clear()
      router.replace(next)
    },
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return
    login.mutate()
  }

  return (
    <AuthCard className={GLASS_CARD}>
      <form onSubmit={submit} autoComplete="off">
        <div className="px-6 pt-5">
          <h1 className="text-[17px] leading-tight font-medium text-ink">Sign in</h1>
          <p className="mt-1.5 text-[13px] text-ink-3">Use the account created during setup.</p>
        </div>
        <div className="space-y-4 px-6 py-5">
          <div>
            <FieldLabel htmlFor="login-username">Username</FieldLabel>
            <Input
              id="login-username"
              ref={usernameRef}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              name="montic-user"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              className={inputCls}
            />
          </div>
          <div>
            <FieldLabel htmlFor="login-password">Password</FieldLabel>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                name="montic-pass"
                autoComplete="off"
                spellCheck={false}
                required
                className={cn(inputCls, "pr-10", login.isError && "border-red/60")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 grid w-10 cursor-pointer place-items-center text-ink-3 transition-colors hover:text-ink"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          {login.isError ? (
            <p role="alert" className="rounded-lg border border-red/30 bg-red/6 p-3 text-[12.5px] text-red">
              {errorMessage(login.error)}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={login.isPending || login.isSuccess || !username.trim() || !password}
            className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[9px] bg-[#ededed] px-3.5 text-[13px] font-medium text-[#111] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#ededed]"
          >
            {login.isPending || login.isSuccess ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Sign in
          </button>
        </div>
      </form>
    </AuthCard>
  )
}
