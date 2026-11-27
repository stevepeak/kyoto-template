import { APP_CONNECTOR_ID } from '@app/wf-host'
import {
  disconnectOwnerConnector,
  ensureConnector,
  listOwnerConnectors,
  refreshConnectorCatalog,
  startOwnerConnectorAuth,
} from '@stevepeak/007/server'

import { PRODUCT_NAME } from './brand'
import { cfVar } from './cf-env'
import { APP_MCP_PATH, resourceUrl } from './mcp-resources'
import { getWfDb } from './wf-handler-options'

/** Must match `connectorCallbackPath` in lib/wf-handler-options.ts. */
const CALLBACK_PATH = '/api/wf/connectors/callback'

/**
 * Whether the chat assistant can act as this user through the app MCP.
 * - `unavailable`: the deployment has no `WF_CONNECTOR_KEY`, so connectors are off.
 * - `disconnected`: the user hasn't connected yet, or revoked the connection.
 * - `connected`: chat runs this user starts can call the app's tools as them.
 */
export type AppConnectorState = 'unavailable' | 'disconnected' | 'connected'

function owner(userId: string) {
  return { scope: 'user', id: userId } as const
}

/**
 * The app MCP as a 007 connector. Created on first use, then left alone: an
 * admin may tune it on the connectors page.
 */
async function ensureAppConnector(): Promise<void> {
  await ensureConnector({
    db: getWfDb(),
    id: APP_CONNECTOR_ID,
    label: PRODUCT_NAME,
    url: resourceUrl(APP_MCP_PATH),
    note: 'This app’s own MCP. Each person connects it from the chat, so the assistant acts as them.',
    // `next dev` serves the MCP on http://localhost, which 007 refuses
    // without this explicit opt-in.
    allowInsecureUrl: process.env.NODE_ENV === 'development',
  })
}

export async function appConnectorState(args: {
  userId: string
}): Promise<AppConnectorState> {
  const secret = cfVar('WF_CONNECTOR_KEY')
  if (!secret) return 'unavailable'
  const db = getWfDb()
  const connectors = await listOwnerConnectors({
    db,
    owner: owner(args.userId),
  })
  const connector = connectors.find((c) => c.id === APP_CONNECTOR_ID)
  const connection = connector?.connection
  const isConnected =
    connection?.status === 'connected' ||
    (connection?.status === 'expired' && connection.canRefresh)
  if (!connector || !isConnected) return 'disconnected'

  // The MCP lists its tools only to an authenticated caller, so the shared
  // catalog stays empty until the first person connects. Read it now.
  // TODO: refresh on a schedule (or on deploy) so new or changed app tools
  // reach agents without waiting for someone to reconnect.
  if (connector.toolCount === 0) {
    await refreshConnectorCatalog({
      db,
      secret,
      connectorId: APP_CONNECTOR_ID,
      owner: owner(args.userId),
    })
  }
  return 'connected'
}

/** Begin the OAuth round trip; the browser goes to `authorizationUrl`. */
export async function startAppConnector(args: {
  userId: string
  origin: string
  /** A same-origin path to land on afterwards. */
  returnTo: string
}): Promise<{ authorizationUrl: string }> {
  const secret = cfVar('WF_CONNECTOR_KEY')
  if (!secret)
    throw new Error('Connectors are not configured (WF_CONNECTOR_KEY).')
  await ensureAppConnector()
  return await startOwnerConnectorAuth({
    db: getWfDb(),
    secret,
    connectorId: APP_CONNECTOR_ID,
    owner: owner(args.userId),
    redirectUri: new URL(CALLBACK_PATH, args.origin).href,
    userId: args.userId,
    returnTo: args.returnTo,
  })
}

export async function disconnectAppConnector(args: {
  userId: string
}): Promise<void> {
  await disconnectOwnerConnector({
    db: getWfDb(),
    connectorId: APP_CONNECTOR_ID,
    owner: owner(args.userId),
  })
}
