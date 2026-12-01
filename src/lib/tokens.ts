export const TOKEN_SCOPES = ["service_discovery", "mcp"] as const
export type TokenScope = (typeof TOKEN_SCOPES)[number]

export const TOKEN_RESOURCES = ["metrics", "servers", "targets", "data_sources"] as const
export type TokenResource = (typeof TOKEN_RESOURCES)[number]

export type TokenAccess = "read" | "write"

export const RESOURCE_INFO: Record<TokenResource, { label: string; description: string }> = {
  metrics: { label: "Metrics", description: "Run PromQL queries against Prometheus" },
  servers: { label: "Servers", description: "Machines running node_exporter" },
  targets: { label: "Scrape targets", description: "Everything Prometheus scrapes, including targets added through montic" },
  data_sources: { label: "Data sources", description: "Prometheus and Alertmanager connections" },
}

export const MCP_TOOL_NAMES = [
  "query",
  "query_range",
  "label_values",
  "list_servers",
  "list_targets",
  "list_managed_targets",
  "add_targets",
  "update_target",
  "delete_target",
  "list_data_sources",
  "test_data_source",
  "add_data_source",
  "update_data_source",
  "delete_data_source",
] as const
export type McpToolName = (typeof MCP_TOOL_NAMES)[number]

export type McpToolInfo = { name: McpToolName; resource: TokenResource; access: TokenAccess; description: string }

export const MCP_TOOLS: McpToolInfo[] = [
  { name: "query", resource: "metrics", access: "read", description: "Run an instant PromQL query" },
  { name: "query_range", resource: "metrics", access: "read", description: "Run a PromQL query over a time window" },
  { name: "label_values", resource: "metrics", access: "read", description: "List the values of a label" },
  { name: "list_servers", resource: "servers", access: "read", description: "Servers with CPU, memory, disk and uptime" },
  { name: "list_targets", resource: "targets", access: "read", description: "Scrape targets and their health" },
  { name: "list_managed_targets", resource: "targets", access: "read", description: "Targets added through montic" },
  { name: "add_targets", resource: "targets", access: "write", description: "Add targets served to Prometheus via http_sd" },
  { name: "update_target", resource: "targets", access: "write", description: "Edit, enable or disable a managed target" },
  { name: "delete_target", resource: "targets", access: "write", description: "Remove a managed target" },
  { name: "list_data_sources", resource: "data_sources", access: "read", description: "Configured data sources (no secrets)" },
  { name: "test_data_source", resource: "data_sources", access: "read", description: "Check that a data source is reachable" },
  { name: "add_data_source", resource: "data_sources", access: "write", description: "Connect a Prometheus or Alertmanager" },
  { name: "update_data_source", resource: "data_sources", access: "write", description: "Change a data source or make it the default" },
  { name: "delete_data_source", resource: "data_sources", access: "write", description: "Remove a data source" },
]

export const READ_TOOLS: McpToolName[] = MCP_TOOLS.filter((t) => t.access === "read").map((t) => t.name)

export function allowedTools(tools: readonly string[]) {
  return MCP_TOOLS.filter((t) => tools.includes(t.name))
}

export const EXPIRY_OPTIONS = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "365", label: "1 year", days: 365 },
  { value: "never", label: "Never", days: null },
] as const

export type TokenStatus = "active" | "expired" | "revoked"

export function tokenStatus(t: { revoked_at: string | Date | null; expires_at: string | Date | null }, now = Date.now()): TokenStatus {
  if (t.revoked_at) return "revoked"
  if (t.expires_at && new Date(t.expires_at).getTime() <= now) return "expired"
  return "active"
}

export const TOKEN_PREFIX: Record<TokenScope, string> = { service_discovery: "montic_sd", mcp: "montic_mcp" }
