import { z } from 'zod'

import {
  appConnectorState,
  disconnectAppConnector,
  startAppConnector,
} from '@/lib/app-connector'
import { getAuth } from '@/lib/auth'

/**
 * The signed-in user's connection between the chat assistant and the app MCP
 * (see lib/app-connector.ts). Session only, never an API key: connecting
 * grants the assistant this account, so a person has to be the one doing it.
 */
async function sessionUserId(req: Request): Promise<string | null> {
  const session = await getAuth().api.getSession({ headers: req.headers })
  return session?.user?.id ?? null
}

function unauthorized(): Response {
  return Response.json({ error: 'Unauthorized' }, { status: 401 })
}

export async function GET(req: Request) {
  const userId = await sessionUserId(req)
  if (!userId) return unauthorized()
  return Response.json({ state: await appConnectorState({ userId }) })
}

const startSchema = z.object({
  /** Where to land once connected: a same-origin path. */
  returnTo: z.string().startsWith('/').max(500),
})

/** Starts the OAuth round trip; the client navigates to `authorizationUrl`. */
export async function POST(req: Request) {
  const userId = await sessionUserId(req)
  if (!userId) return unauthorized()
  const parsed = startSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const { authorizationUrl } = await startAppConnector({
    userId,
    origin: new URL(req.url).origin,
    returnTo: parsed.data.returnTo,
  })
  return Response.json({ authorizationUrl })
}

export async function DELETE(req: Request) {
  const userId = await sessionUserId(req)
  if (!userId) return unauthorized()
  await disconnectAppConnector({ userId })
  return Response.json({ ok: true })
}
