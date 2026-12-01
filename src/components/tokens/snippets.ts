export function mcpUrl(baseUrl: string) {
  return `${baseUrl.replace(/\/+$/, "")}/mcp`
}

export function claudeCodeSnippet(baseUrl: string, token?: string | null) {
  return `claude mcp add --transport http montic ${mcpUrl(baseUrl)} \\\n  --header "Authorization: Bearer ${token || "<MONTIC_MCP_TOKEN>"}"`
}

export function jsonConfigSnippet(baseUrl: string, token?: string | null) {
  return JSON.stringify(
    {
      mcpServers: {
        montic: {
          url: mcpUrl(baseUrl),
          headers: { Authorization: `Bearer ${token || "<MONTIC_MCP_TOKEN>"}` },
        },
      },
    },
    null,
    2,
  )
}
