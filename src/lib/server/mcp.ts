import { NextRequest } from "next/server"
import { McpServer, type CallToolResult } from "@modelcontextprotocol/server"
import { z } from "zod"

import { GET as getServers } from "@/app/api/servers/route"
import { GET as getTargets } from "@/app/api/targets/route"
import { GET as getManagedTargets, POST as postManagedTargets } from "@/app/api/managed-targets/route"
import { DELETE as deleteManagedTarget, PATCH as patchManagedTarget } from "@/app/api/managed-targets/[id]/route"
import { POST as postDataSource } from "@/app/api/data-sources/route"
import { DELETE as deleteDataSource, PATCH as patchDataSource } from "@/app/api/data-sources/[id]/route"
import { POST as testDataSource } from "@/app/api/data-sources/test/route"
import { isTimeRange } from "@/lib/time-range"
import { allowedTools } from "@/lib/tokens"
import { isDemoMode, listDataSources, resolvePrometheus } from "./data-sources"

const MAX_SERIES = 50
const MAX_POINTS = 300
const MAX_WINDOW_MINUTES = 7 * 24 * 60
const MAX_LABEL_VALUES = 500

class ToolError extends Error {}

type RouteHandler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>

async function callRoute(
  handler: RouteHandler,
  opts: { path: string; method?: string; body?: unknown; id?: string },
): Promise<unknown> {
  const req = new NextRequest(new URL(opts.path, "http://montic.internal"), {
    method: opts.method ?? "GET",
    headers: opts.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  const res = await handler(req, { params: Promise.resolve({ id: opts.id ?? "" }) })
  const data = (await res.json().catch(() => null)) as { error?: { message?: string; details?: unknown } } | null
  if (!res.ok) {
    const details = Array.isArray(data?.error?.details)
      ? (data.error.details as { message?: string; path?: unknown[] }[])
          .map((d) => [d.path?.join("."), d.message].filter(Boolean).join(": "))
          .join("; ")
      : ""
    throw new ToolError([data?.error?.message ?? `Request failed (HTTP ${res.status})`, details].filter(Boolean).join(" — "))
  }
  return data
}

function path(base: string, params: Record<string, string | number | undefined | null>) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v))
  const s = sp.toString()
  return s ? `${base}?${s}` : base
}

function json(data: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] }
}

function safe<A>(fn: (args: A) => Promise<unknown>) {
  return async (args: A): Promise<CallToolResult> => {
    try {
      return json(await fn(args))
    } catch (err) {
      return { isError: true, content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }] }
    }
  }
}

async function dataSourceId(ref: string | undefined, kind?: "prometheus") {
  if (!ref) return undefined
  const list = await listDataSources()
  const needle = ref.trim().toLowerCase()
  const match = list.find((d) => (d.id === ref || d.name.toLowerCase() === needle) && (!kind || d.kind === kind))
  if (!match) throw new ToolError(`No ${kind ? "Prometheus " : ""}data source matches "${ref}". Call list_data_sources.`)
  return match.id
}

async function prometheus(ref: string | undefined) {
  if (isDemoMode()) throw new ToolError("PromQL queries are not available while montic runs in demo mode.")
  const resolved = await resolvePrometheus(await dataSourceId(ref, "prometheus"))
  if (!resolved) throw new ToolError("No Prometheus data source is configured.")
  return resolved
}

function capSeries<T>(items: T[]) {
  return { series: items.slice(0, MAX_SERIES), total_series: items.length, truncated: items.length > MAX_SERIES }
}

const dataSourceArg = z
  .string()
  .optional()
  .describe("Data source id or name. Omit to use the default Prometheus.")

const targetFields = {
  job: z.string().optional().describe("Prometheus job name, e.g. node"),
  display_name: z.string().nullish(),
  scheme: z.enum(["http", "https"]).optional(),
  metrics_path: z.string().optional().describe("Defaults to /metrics"),
  scrape_interval: z.string().nullish().describe("Prometheus duration, e.g. 30s"),
  scrape_timeout: z.string().nullish(),
  module: z.string().nullish().describe("blackbox_exporter module"),
  labels: z.record(z.string(), z.string()).optional(),
  tls_skip_verify: z.boolean().optional(),
  basic_auth_username: z.string().nullish(),
  basic_auth_password: z.string().nullish(),
  enabled: z.boolean().optional(),
}

function defined<T extends Record<string, unknown>>(obj: T) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined))
}

type Register = (server: McpServer) => void

const READ = { readOnlyHint: true, openWorldHint: false } as const
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true, openWorldHint: false } as const

const TOOLS: Record<string, Register> = {
  query: (s) =>
    s.registerTool(
      "query",
      {
        title: "PromQL instant query",
        description: `Evaluate a PromQL expression at one point in time. Returns up to ${MAX_SERIES} series.`,
        inputSchema: z.object({
          query: z.string().min(1).describe("PromQL expression, e.g. up or 100 - avg by (instance) (rate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100"),
          time: z.number().optional().describe("Unix seconds. Defaults to now."),
          data_source: dataSourceArg,
        }),
        annotations: READ,
      },
      safe(async ({ query, time, data_source }) => {
        const { ds, client } = await prometheus(data_source)
        const result = await client.query(query, time)
        return {
          data_source: ds.name,
          ...capSeries(result.map((r) => ({ metric: r.metric, value: Number(r.value[1]), time: r.value[0] }))),
        }
      }),
    ),

  query_range: (s) =>
    s.registerTool(
      "query_range",
      {
        title: "PromQL range query",
        description: `Evaluate a PromQL expression over the last N minutes (max ${MAX_WINDOW_MINUTES}). Returns up to ${MAX_SERIES} series of at most ${MAX_POINTS} points each.`,
        inputSchema: z.object({
          query: z.string().min(1),
          minutes: z.number().int().min(1).max(MAX_WINDOW_MINUTES).default(60).describe("Window ending now"),
          step_seconds: z.number().int().min(1).optional().describe("Resolution; raised automatically to stay under the point limit"),
          data_source: dataSourceArg,
        }),
        annotations: READ,
      },
      safe(async ({ query, minutes, step_seconds, data_source }) => {
        const { ds, client } = await prometheus(data_source)
        const end = Math.floor(Date.now() / 1000)
        const start = end - minutes * 60
        const step = Math.max(step_seconds ?? 0, Math.ceil((end - start) / MAX_POINTS), 1)
        const result = await client.queryRange(query, { start, end, step })
        return {
          data_source: ds.name,
          start,
          end,
          step_seconds: step,
          ...capSeries(result.map((r) => ({ metric: r.metric, values: r.values.map(([t, v]) => [t, Number(v)]) }))),
        }
      }),
    ),

  label_values: (s) =>
    s.registerTool(
      "label_values",
      {
        title: "Label values",
        description: `List values of a label (e.g. job, instance, __name__ for metric names). Returns up to ${MAX_LABEL_VALUES}.`,
        inputSchema: z.object({
          label: z.string().min(1),
          match: z.string().optional().describe("Series selector to narrow the values, e.g. {job=\"node\"}"),
          data_source: dataSourceArg,
        }),
        annotations: READ,
      },
      safe(async ({ label, match, data_source }) => {
        const { ds, client } = await prometheus(data_source)
        const values = await client.labelValues(label, match)
        return {
          data_source: ds.name,
          values: values.slice(0, MAX_LABEL_VALUES),
          total: values.length,
          truncated: values.length > MAX_LABEL_VALUES,
        }
      }),
    ),

  list_servers: (s) =>
    s.registerTool(
      "list_servers",
      {
        title: "List servers",
        description:
          "Machines running node_exporter with CPU, memory, disk, load, uptime and the other exporters scraped on the same host.",
        inputSchema: z.object({
          range: z.enum(["5m", "15m", "1h", "6h", "24h", "7d"]).default("1h").describe("Window for the sparkline history"),
          data_source: dataSourceArg,
        }),
        annotations: READ,
      },
      safe(async ({ range, data_source }) => {
        const ds = await dataSourceId(data_source, "prometheus")
        const data = (await callRoute(getServers, {
          path: path("/api/servers", { ds, range: isTimeRange(range) ? range : "1h" }),
        })) as { servers?: { cpu_history?: unknown }[] }
        const servers = (data.servers ?? []).map((server) => {
          const { cpu_history: _history, ...rest } = server
          void _history
          return rest
        })
        return { ...data, servers }
      }),
    ),

  list_targets: (s) =>
    s.registerTool(
      "list_targets",
      {
        title: "List scrape targets",
        description: "All scrape targets Prometheus knows about, with health, last scrape and errors.",
        inputSchema: z.object({ data_source: dataSourceArg }),
        annotations: READ,
      },
      safe(async ({ data_source }) =>
        callRoute(getTargets, { path: path("/api/targets", { ds: await dataSourceId(data_source, "prometheus") }) }),
      ),
    ),

  list_managed_targets: (s) =>
    s.registerTool(
      "list_managed_targets",
      {
        title: "List managed targets",
        description: "Targets added through montic and served to Prometheus via http_sd. Use their ids with update_target and delete_target.",
        inputSchema: z.object({ job: z.string().optional(), data_source: dataSourceArg }),
        annotations: READ,
      },
      safe(async ({ job, data_source }) =>
        callRoute(getManagedTargets, {
          path: path("/api/managed-targets", { job, ds: await dataSourceId(data_source, "prometheus") }),
        }),
      ),
    ),

  add_targets: (s) =>
    s.registerTool(
      "add_targets",
      {
        title: "Add targets",
        description: "Add one or more host:port targets for a job. Prometheus picks them up on its next http_sd refresh.",
        inputSchema: z.object({
          addresses: z.array(z.string()).min(1).max(100).describe("host:port, e.g. 10.0.0.5:9100"),
          ...targetFields,
          job: z.string().describe("Prometheus job name, e.g. node"),
          data_source: dataSourceArg,
        }),
        annotations: WRITE,
      },
      safe(async ({ data_source, ...fields }) =>
        callRoute(postManagedTargets, {
          path: "/api/managed-targets",
          method: "POST",
          body: defined({ ...fields, data_source_id: await dataSourceId(data_source, "prometheus") }),
        }),
      ),
    ),

  update_target: (s) =>
    s.registerTool(
      "update_target",
      {
        title: "Update target",
        description: "Change a managed target. Set enabled to false to stop serving it without deleting it.",
        inputSchema: z.object({ id: z.string(), address: z.string().optional(), ...targetFields }),
        annotations: { ...WRITE, idempotentHint: true },
      },
      safe(async ({ id, ...fields }) =>
        callRoute(patchManagedTarget, { path: `/api/managed-targets/${id}`, method: "PATCH", id, body: defined(fields) }),
      ),
    ),

  delete_target: (s) =>
    s.registerTool(
      "delete_target",
      {
        title: "Delete target",
        description: "Remove a managed target. Prometheus drops it on its next http_sd refresh.",
        inputSchema: z.object({ id: z.string() }),
        annotations: DESTRUCTIVE,
      },
      safe(async ({ id }) => callRoute(deleteManagedTarget, { path: `/api/managed-targets/${id}`, method: "DELETE", id })),
    ),

  list_data_sources: (s) =>
    s.registerTool(
      "list_data_sources",
      {
        title: "List data sources",
        description: "Prometheus and Alertmanager connections. Passwords and tokens are never returned.",
        inputSchema: z.object({}),
        annotations: READ,
      },
      safe(async () => ({ data_sources: await listDataSources() })),
    ),

  test_data_source: (s) =>
    s.registerTool(
      "test_data_source",
      {
        title: "Test data source",
        description: "Check that a data source is reachable and report its version and latency.",
        inputSchema: z.object({ data_source: z.string().describe("Data source id or name") }),
        annotations: READ,
      },
      safe(async ({ data_source }) =>
        callRoute(testDataSource, {
          path: "/api/data-sources/test",
          method: "POST",
          body: { id: await dataSourceId(data_source) },
        }),
      ),
    ),

  add_data_source: (s) =>
    s.registerTool(
      "add_data_source",
      {
        title: "Add data source",
        description: "Connect a Prometheus or Alertmanager server.",
        inputSchema: z.object({
          name: z.string(),
          url: z.string().describe("Server root, without /api/v1"),
          kind: z.enum(["prometheus", "alertmanager"]).default("prometheus"),
          auth_type: z.enum(["none", "basic", "bearer"]).default("none"),
          username: z.string().nullish(),
          secret: z.string().nullish().describe("Password (basic) or token (bearer)"),
          is_default: z.boolean().optional(),
        }),
        annotations: WRITE,
      },
      safe(async (args) => callRoute(postDataSource, { path: "/api/data-sources", method: "POST", body: defined(args) })),
    ),

  update_data_source: (s) =>
    s.registerTool(
      "update_data_source",
      {
        title: "Update data source",
        description: "Change a data source, or set is_default to true to make it the default.",
        inputSchema: z.object({
          data_source: z.string().describe("Data source id or name"),
          name: z.string().optional(),
          url: z.string().optional(),
          auth_type: z.enum(["none", "basic", "bearer"]).optional(),
          username: z.string().nullish(),
          secret: z.string().nullish(),
          is_default: z.boolean().optional(),
        }),
        annotations: { ...WRITE, idempotentHint: true },
      },
      safe(async ({ data_source, ...fields }) => {
        const id = (await dataSourceId(data_source)) ?? ""
        return callRoute(patchDataSource, { path: `/api/data-sources/${id}`, method: "PATCH", id, body: defined(fields) })
      }),
    ),

  delete_data_source: (s) =>
    s.registerTool(
      "delete_data_source",
      {
        title: "Delete data source",
        description: "Remove a data source and the targets added to it through montic.",
        inputSchema: z.object({ data_source: z.string().describe("Data source id or name") }),
        annotations: DESTRUCTIVE,
      },
      safe(async ({ data_source }) => {
        const id = (await dataSourceId(data_source)) ?? ""
        return callRoute(deleteDataSource, { path: `/api/data-sources/${id}`, method: "DELETE", id })
      }),
    ),
}

export function createMcpServer(allowed: readonly string[]) {
  const tools = allowedTools(allowed)
  const server = new McpServer(
    { name: "montic", version: process.env.MONTIC_VERSION ?? "0.0.0" },
    {
      instructions:
        "montic is a self-hosted monitoring UI for Prometheus and node_exporter. Use list_data_sources to see which Prometheus servers exist; metric tools use the default one unless you pass data_source.",
    },
  )
  for (const tool of tools) TOOLS[tool.name]?.(server)
  return { server, tools: tools.map((t) => t.name) }
}
