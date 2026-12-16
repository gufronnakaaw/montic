
export type PromAuth =
  | { type: "none" }
  | { type: "basic"; username: string; password: string }
  | { type: "bearer"; token: string }

export type PromConfig = {
  url: string
  auth?: PromAuth
  timeoutMs?: number
}

export type PromLabels = Record<string, string>
export type PromSample = [number, string]

export type PromVectorItem = { metric: PromLabels; value: PromSample }
export type PromMatrixItem = { metric: PromLabels; values: PromSample[] }

export type PromActiveTarget = {
  discoveredLabels: PromLabels
  labels: PromLabels
  scrapePool: string
  scrapeUrl: string
  globalUrl: string
  lastError: string
  lastScrape: string
  lastScrapeDuration: number
  health: "up" | "down" | "unknown"
  scrapeInterval: string
  scrapeTimeout: string
}

export type PromBuildInfo = {
  version: string
  revision: string
  branch: string
  goVersion: string
}

export type PromMetricMetadata = { type: string; help: string; unit: string }

export class PrometheusError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly errorType?: string,
  ) {
    super(message)
    this.name = "PrometheusError"
  }
}

type ApiEnvelope<T> =
  | { status: "success"; data: T; warnings?: string[] }
  | { status: "error"; errorType: string; error: string }

export type PromClient = ReturnType<typeof createPromClient>

export function createPromClient(config: PromConfig) {
  const base = config.url.replace(/\/+$/, "")
  const timeoutMs = config.timeoutMs ?? 10_000

  const headers: Record<string, string> = { Accept: "application/json" }
  if (config.auth?.type === "basic") {
    headers.Authorization = `Basic ${Buffer.from(`${config.auth.username}:${config.auth.password}`).toString("base64")}`
  } else if (config.auth?.type === "bearer") {
    headers.Authorization = `Bearer ${config.auth.token}`
  }

  async function request<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = new URL(`${base}/api/v1/${path}`)
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v))

    let res: Response
    try {
      res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) })
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err)
      throw new PrometheusError(`Cannot reach Prometheus at ${base}: ${reason}`)
    }

    let body: ApiEnvelope<T> | undefined
    try {
      body = (await res.json()) as ApiEnvelope<T>
    } catch {
      throw new PrometheusError(`Unexpected response from ${base} (HTTP ${res.status})`, res.status)
    }
    if (!res.ok || body.status !== "success") {
      const msg = body && body.status === "error" ? body.error : `HTTP ${res.status}`
      throw new PrometheusError(msg, res.status, body && body.status === "error" ? body.errorType : undefined)
    }
    return body.data
  }

  return {
    baseUrl: base,

    async query(expr: string, time?: number): Promise<PromVectorItem[]> {
      const data = await request<{ resultType: string; result: unknown }>("query", { query: expr, time })
      if (data.resultType === "vector") return data.result as PromVectorItem[]
      if (data.resultType === "scalar") return [{ metric: {}, value: data.result as PromSample }]
      return []
    },

    async queryRange(expr: string, opts: { start: number; end: number; step: number }): Promise<PromMatrixItem[]> {
      const data = await request<{ resultType: string; result: PromMatrixItem[] }>("query_range", {
        query: expr,
        start: opts.start,
        end: opts.end,
        step: opts.step,
      })
      return data.result
    },

    async targets(): Promise<PromActiveTarget[]> {
      const data = await request<{ activeTargets: PromActiveTarget[] }>("targets", { state: "active" })
      return data.activeTargets
    },

    async labelValues(label: string, match?: string): Promise<string[]> {
      return request<string[]>(`label/${encodeURIComponent(label)}/values`, match ? { "match[]": match } : {})
    },

    async series(match: string, opts: { start: number; end: number; limit?: number }): Promise<PromLabels[]> {
      return request<PromLabels[]>("series", { "match[]": match, start: opts.start, end: opts.end, limit: opts.limit })
    },

    async metadata(): Promise<Record<string, PromMetricMetadata[]>> {
      return request<Record<string, PromMetricMetadata[]>>("metadata")
    },

    async buildInfo(): Promise<PromBuildInfo> {
      return request<PromBuildInfo>("status/buildinfo")
    },
  }
}

export const FRESH_UNAME = "node_uname_info and (time() - timestamp(node_uname_info) < 120)"

export function sampleValue(sample: PromSample | undefined): number | null {
  if (!sample) return null
  const n = Number(sample[1])
  return Number.isFinite(n) ? n : null
}
