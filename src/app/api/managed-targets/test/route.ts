import { handle, ok, readJson } from "@/lib/server/http"
import { testTarget, testTargetSchema, type TargetTestResult } from "@/lib/server/targets"

export type TargetTestResponse = TargetTestResult

export const POST = handle(async (req: Request) => {
  const body = await readJson(req, testTargetSchema)
  return ok<TargetTestResponse>(await testTarget(body))
})
