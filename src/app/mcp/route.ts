import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/server"

import { verifyApiToken } from "@/lib/server/api-tokens"
import { createMcpServer } from "@/lib/server/mcp"

async function handleMcp(req: Request): Promise<Response> {
  const auth = await verifyApiToken(
    req,
    "mcp",
    "Missing bearer token. Create an MCP token in montic under Settings → API tokens and send it as Authorization: Bearer <token>.",
  )
  if (!auth.ok) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: auth.message, data: { code: auth.code } }, id: null },
      {
        status: auth.status,
        headers: auth.status === 401 ? { "WWW-Authenticate": 'Bearer realm="montic"' } : undefined,
      },
    )
  }

  const { server } = createMcpServer(auth.tools)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  return transport.handleRequest(req)
}

export const POST = handleMcp
export const GET = handleMcp
export const DELETE = handleMcp
