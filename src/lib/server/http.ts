import { unstable_rethrow } from "next/navigation"
import { NextResponse } from "next/server"
import { ZodError, type ZodType } from "zod"

import { PrometheusError } from "@/lib/prometheus/client"

export type ApiErrorBody = { error: { code: string; message: string; details?: unknown } }

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init)
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json<ApiErrorBody>({ error: { code, message, details } }, { status })
}

export async function readJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined
  }
  return schema.parse(body)
}

export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args)
    } catch (err) {
      unstable_rethrow(err)
      if (err instanceof ZodError) {
        return fail(400, "invalid_request", "Invalid request", err.issues)
      }
      if (err instanceof PrometheusError) {
        return fail(502, "prometheus_error", err.message)
      }
      if (isPrismaUniqueError(err)) {
        return fail(409, "conflict", "A record with the same unique value already exists")
      }
      if (isPrismaNotFound(err)) {
        return fail(404, "not_found", "Record not found")
      }
      console.error("[api]", err)
      return fail(500, "internal_error", err instanceof Error ? err.message : "Unexpected error")
    }
  }
}

function isPrismaUniqueError(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002"
}

function isPrismaNotFound(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2025"
}
