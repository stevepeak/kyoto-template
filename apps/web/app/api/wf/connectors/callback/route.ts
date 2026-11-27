import { createWfConnectorCallback } from '@stevepeak/007/server'

import { getAuth } from '@/lib/auth'
import { cfVar } from '@/lib/cf-env'
import { getWfDb } from '@/lib/wf-handler-options'

/**
 * The MCP-connector OAuth redirect target. The path is registered with each
 * authorization server as the redirect URI, so it must match
 * `connectorCallbackPath` in lib/wf-handler-options.ts exactly.
 *
 * Any signed-in user may land here, not only workflow admins: everyone
 * connects the chat assistant to their own account (lib/app-connector.ts).
 * That is safe because 007 binds each flow to the user who STARTED it, and the
 * credential owner was fixed then too. Admin flows start behind `/api/wf`'s
 * `canUseWorkflows` gate, and only that admin can finish them.
 */
export const GET = createWfConnectorCallback({
  resolveDb: getWfDb,
  resolveContext: async (req) => {
    const session = await getAuth().api.getSession({ headers: req.headers })
    const userId = session?.user?.id
    if (!userId) throw new Error('Unauthorized')
    return { userId }
  },
  resolveSecret: () => cfVar('WF_CONNECTOR_KEY'),
  defaultReturnTo: '/workflows/connectors',
})
