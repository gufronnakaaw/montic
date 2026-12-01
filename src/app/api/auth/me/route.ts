import { getCurrentUser, type CurrentUser } from "@/lib/server/auth"
import { fail, handle, ok } from "@/lib/server/http"

export type MeResponse = { user: CurrentUser }

export const GET = handle(async () => {
  const user = await getCurrentUser()
  if (!user) return fail(401, "unauthorized", "Sign in to continue")
  return ok<MeResponse>({ user })
})
