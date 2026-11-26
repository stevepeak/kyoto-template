import { WF_MCP_SCOPES } from '@/lib/mcp-resources'
import { createWfMcpRoute } from '@/lib/wf-mcp'

/** 007 workflow MCP — read + write tools (requires `wf:write`). */
export const POST = createWfMcpRoute([WF_MCP_SCOPES.write])
