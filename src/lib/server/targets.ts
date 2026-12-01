import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import { connect } from "node:net"
import { isIP } from "node:net"
import { z } from "zod"

import { getDb } from "@/lib/db"
import type { PromActiveTarget } from "@/lib/prometheus/client"
import { decryptSecret } from "./crypto"

export const LABEL_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/
export const JOB_RE = /^[a-zA-Z][a-zA-Z0-9_-]*$/
const DURATION_RE = /^\d+(ms|s|m|h)$/
const HOST_RE = /^(?=.{1,253}$)[a-zA-Z0-9]([a-zA-Z0-9_.-]*[a-zA-Z0-9])?$/

export function addressError(address: string): string | null {
  const a = address.trim()
  if (!a) return "Address is required"
  if (/^https?:\/\//i.test(a)) {
    try {
      new URL(a)
      return null
    } catch {
      return `"${a}" is not a valid URL`
    }
  }
  if (/\s|\//.test(a)) return `"${a}" must be host:port`
  const v6 = /^\[([0-9a-fA-F:]+)\](?::(\d{1,5}))?$/.exec(a)
  if (v6) return isIP(v6[1]) === 6 ? null : `"${a}" is not a valid IPv6 address`
  const idx = a.lastIndexOf(":")
  const host = idx === -1 ? a : a.slice(0, idx)
  const port = idx === -1 ? null : a.slice(idx + 1)
  if (!HOST_RE.test(host)) return `"${host}" is not a valid host name or IP`
  if (port !== null && (!/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535)) return `"${port}" is not a valid port`
  return null
}

const labelsSchema = z
  .record(z.string(), z.string().max(1024))
  .superRefine((labels, ctx) => {
    for (const key of Object.keys(labels)) {
      if (key.startsWith("__")) {
        ctx.addIssue({ code: "custom", message: `Label "${key}": names starting with __ are reserved`, path: [key] })
      } else if (!LABEL_NAME_RE.test(key)) {
        ctx.addIssue({ code: "custom", message: `Label "${key}" is not a valid Prometheus label name`, path: [key] })
      } else if (key === "job" || key === "instance" || key.startsWith("montic_")) {
        ctx.addIssue({ code: "custom", message: `Label "${key}" is set by montic/Prometheus`, path: [key] })
      }
    }
  })

const duration = z
  .string()
  .trim()
  .regex(DURATION_RE, "Use a Prometheus duration such as 15s or 1m")
  .nullish()
  .or(z.literal("").transform(() => null))

const metricsPath = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .refine((v) => v.startsWith("/"), "Metrics path must start with /")

const targetFields = {
  job: z.string().trim().min(1).max(64).regex(JOB_RE, "Job: start with a letter; use letters, digits, - and _"),
  display_name: z.string().trim().max(128).nullish(),
  scheme: z.enum(["http", "https"]).default("http"),
  metrics_path: metricsPath.default("/metrics"),
  scrape_interval: duration,
  scrape_timeout: duration,
  module: z.string().trim().max(64).nullish(),
  labels: labelsSchema.default({}),
  tls_skip_verify: z.boolean().default(false),
  basic_auth_username: z.string().trim().max(256).nullish(),
  basic_auth_password: z.string().max(4096).nullish(),
  enabled: z.boolean().default(true),
}

const address = z.string().trim().superRefine((v, ctx) => {
  const err = addressError(v)
  if (err) ctx.addIssue({ code: "custom", message: err })
})

export const createTargetsSchema = z
  .object({
    data_source_id: z.string().nullish(),
    address: address.optional(),
    addresses: z.array(address).max(100).optional(),
    ...targetFields,
  })
  .refine((v) => Boolean(v.address) || Boolean(v.addresses?.length), {
    message: "Give at least one address",
    path: ["addresses"],
  })

export const updateTargetSchema = z.object({
  address: address.optional(),
  job: targetFields.job.optional(),
  display_name: targetFields.display_name,
  scheme: z.enum(["http", "https"]).optional(),
  metrics_path: metricsPath.optional(),
  scrape_interval: duration,
  scrape_timeout: duration,
  module: targetFields.module,
  labels: labelsSchema.optional(),
  tls_skip_verify: z.boolean().optional(),
  basic_auth_username: targetFields.basic_auth_username,
  basic_auth_password: targetFields.basic_auth_password,
  enabled: z.boolean().optional(),
})

export const testTargetSchema = z.object({
  address,
  job: z.string().trim().max(64).optional(),
  scheme: z.enum(["http", "https"]).default("http"),
  metrics_path: metricsPath.default("/metrics"),
  module: z.string().trim().max(64).nullish(),
  tls_skip_verify: z.boolean().default(false),
  basic_auth_username: z.string().nullish(),
  basic_auth_password: z.string().nullish(),
})

export type ManagedTargetDTO = {
  id: string
  data_source_id: string
  job: string
  address: string
  display_name: string | null
  scheme: "http" | "https"
  metrics_path: string
  scrape_interval: string | null
  scrape_timeout: string | null
  module: string | null
  labels: Record<string, string>
  tls_skip_verify: boolean
  basic_auth_username: string | null
  has_basic_auth_password: boolean
  enabled: boolean
  created_at: string
  updated_at: string
}

type TargetRow = Awaited<ReturnType<ReturnType<typeof getDb>["target"]["findFirstOrThrow"]>>

export function toTargetDTO(r: TargetRow): ManagedTargetDTO {
  return {
    id: r.id,
    data_source_id: r.data_source_id,
    job: r.job,
    address: r.address,
    display_name: r.display_name,
    scheme: r.scheme,
    metrics_path: r.metrics_path,
    scrape_interval: r.scrape_interval,
    scrape_timeout: r.scrape_timeout,
    module: r.module,
    labels: (r.labels && typeof r.labels === "object" && !Array.isArray(r.labels) ? r.labels : {}) as Record<
      string,
      string
    >,
    tls_skip_verify: r.tls_skip_verify,
    basic_auth_username: r.basic_auth_username,
    has_basic_auth_password: Boolean(r.basic_auth_password),
    enabled: r.enabled,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  }
}

export function decryptTargetPassword(r: { basic_auth_password: string | null }) {
  return r.basic_auth_password ? decryptSecret(r.basic_auth_password) : null
}

export async function resolveTargetDataSource(id?: string | null) {
  const db = getDb()
  if (id) return db.dataSource.findUnique({ where: { id } })
  return (
    (await db.dataSource.findFirst({ where: { is_default: true, kind: "prometheus" } })) ??
    (await db.dataSource.findFirst({ where: { kind: "prometheus" }, orderBy: { created_at: "asc" } }))
  )
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\/+$/, "")

export function matchActiveTargets(active: PromActiveTarget[], address: string, job?: string | null) {
  const a = norm(address)
  return active.filter((t) => {
    const addr = norm(t.discoveredLabels?.__address__ ?? "")
    const inst = norm(t.labels?.instance ?? "")
    const param = norm(t.discoveredLabels?.__param_target ?? t.labels?.__param_target ?? "")
    const hit = addr === a || inst === a || param === a
    return hit && (!job || t.labels?.job === job || t.scrapePool === job)
  })
}

export function isPrivateHost(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase()
  if (isIP(h) === 4) {
    const [a, b] = h.split(".").map(Number)
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b >= 64 && b <= 127)
    )
  }
  if (isIP(h) === 6) return h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")
  return h === "localhost" || /\.(local|internal|lan|home)$/.test(h) || !h.includes(".")
}

export function hostOf(address: string): string {
  if (/^https?:\/\//i.test(address)) {
    try {
      return new URL(address).hostname
    } catch {
      return address
    }
  }
  const v6 = /^\[([^\]]+)\]/.exec(address)
  if (v6) return v6[1]
  const idx = address.lastIndexOf(":")
  return idx === -1 ? address : address.slice(0, idx)
}

type HttpResult = { status: number; body: string; truncated: boolean }

export function httpGet(
  url: string,
  opts: { timeoutMs: number; headers?: Record<string, string>; insecure?: boolean; maxBytes?: number },
): Promise<HttpResult> {
  const maxBytes = opts.maxBytes ?? 32 * 1024 * 1024
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const fn = u.protocol === "https:" ? httpsRequest : httpRequest
    const req = fn(
      u,
      {
        method: "GET",
        headers: { "User-Agent": "montic/0.1 (+target test)", Accept: "text/plain;version=0.0.4,*/*", ...opts.headers },
        timeout: opts.timeoutMs,
        ...(u.protocol === "https:" && opts.insecure ? { rejectUnauthorized: false } : {}),
      },
      (res) => {
        const chunks: Buffer[] = []
        let size = 0
        let truncated = false
        res.on("data", (c: Buffer) => {
          if (truncated) return
          size += c.length
          if (size > maxBytes) {
            truncated = true
            res.destroy()
            resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8"), truncated })
            return
          }
          chunks.push(c)
        })
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8"), truncated }))
        res.on("error", reject)
      },
    )
    const timer = setTimeout(() => req.destroy(new Error(`timed out after ${opts.timeoutMs / 1000}s`)), opts.timeoutMs)
    req.on("timeout", () => req.destroy(new Error(`timed out after ${opts.timeoutMs / 1000}s`)))
    req.on("error", (e) => {
      clearTimeout(timer)
      reject(e)
    })
    req.on("close", () => clearTimeout(timer))
    req.end()
  })
}

function tcpConnect(host: string, port: number, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port })
    const t = setTimeout(() => {
      socket.destroy()
      reject(new Error(`timed out after ${timeoutMs / 1000}s`))
    }, timeoutMs)
    socket.once("connect", () => {
      clearTimeout(t)
      socket.end()
      resolve()
    })
    socket.once("error", (e) => {
      clearTimeout(t)
      reject(e)
    })
  })
}

export function countSeries(body: string): number {
  let n = 0
  for (const line of body.split("\n")) {
    const l = line.trim()
    if (l && !l.startsWith("#")) n++
  }
  return n
}

export type TargetTestResult = {
  address: string
  url: string
  ok: boolean
  status: number | null
  series: number | null
  latency_ms: number
  error?: string
  note?: string
}

const PRIVATE_NOTE =
  "Private address: montic tested it from its own server. If montic runs in the cloud it may not reach your private network even though Prometheus can."

function errorText(err: unknown): string {
  if (!(err instanceof Error)) return String(err)
  const code = (err as NodeJS.ErrnoException).code
  if (code === "ECONNREFUSED") return `connection refused (${err.message})`
  if (code === "ENOTFOUND") return `host not found (${err.message})`
  if (code === "ECONNRESET") return `connection reset (${err.message})`
  return err.message
}

export async function testTarget(input: z.infer<typeof testTargetSchema>): Promise<TargetTestResult> {
  const started = performance.now()
  const elapsed = () => Math.round(performance.now() - started)
  const host = hostOf(input.address)
  const note = isPrivateHost(host) ? PRIVATE_NOTE : undefined
  const isUrl = /^https?:\/\//i.test(input.address)
  const blackbox = input.job === "blackbox" || Boolean(input.module)

  if (blackbox && input.module === "icmp") {
    return {
      address: input.address,
      url: input.address,
      ok: false,
      status: null,
      series: null,
      latency_ms: 0,
      error: "ICMP probes can't be tested from montic; Prometheus' blackbox_exporter will probe it.",
      note,
    }
  }
  if (blackbox && !isUrl) {
    const idx = input.address.lastIndexOf(":")
    const port = Number(input.address.slice(idx + 1))
    try {
      await tcpConnect(host, port, 5000)
      return { address: input.address, url: `tcp://${input.address}`, ok: true, status: null, series: null, latency_ms: elapsed(), note }
    } catch (err) {
      return { address: input.address, url: `tcp://${input.address}`, ok: false, status: null, series: null, latency_ms: elapsed(), error: errorText(err), note }
    }
  }

  const url = isUrl ? input.address : `${input.scheme}://${input.address}${input.metrics_path}`
  const headers: Record<string, string> = {}
  if (input.basic_auth_username) {
    headers.Authorization = `Basic ${Buffer.from(`${input.basic_auth_username}:${input.basic_auth_password ?? ""}`).toString("base64")}`
  }
  try {
    const res = await httpGet(url, { timeoutMs: 5000, headers, insecure: input.tls_skip_verify })
    const ok = res.status >= 200 && res.status < 300
    return {
      address: input.address,
      url,
      ok,
      status: res.status,
      series: ok && !isUrl ? countSeries(res.body) : null,
      latency_ms: elapsed(),
      ...(ok ? {} : { error: `HTTP ${res.status}` }),
      note,
    }
  } catch (err) {
    return { address: input.address, url, ok: false, status: null, series: null, latency_ms: elapsed(), error: errorText(err), note }
  }
}
