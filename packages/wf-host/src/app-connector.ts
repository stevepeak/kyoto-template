import type { RunContext, WfConnectionOwner } from '@stevepeak/007'

/**
 * The app's own MCP server (`/api/mcp`), registered as a 007 connector so
 * agents get its tools as `mcp:app:<tool>` (or all of them as `mcp:app:*`).
 *
 * Permanent: the id is frozen into every published agent config that names
 * one of its tools. Renaming it means re-creating the connector.
 */
export const APP_CONNECTOR_ID = 'app'

/**
 * Whose connector credential a run uses (`WfSdkConfig.resolveConnectionOwner`).
 *
 * A run someone started (a chat message → `actorId`) acts as that person, through
 * the credential THEY granted by connecting the assistant. So the app MCP
 * enforces their access, the same as any other MCP client. A run nobody started
 * (a schedule, an eval) falls back to the workspace credential.
 *
 * This applies to every connector, not only the app's. A third-party connector
 * used in a chat run therefore needs a per-user credential too.
 * TODO: if you add one that should stay workspace-wide, use a separate workflow
 * that runs without an actor.
 */
export function resolveConnectionOwner(
  ctx: RunContext,
): WfConnectionOwner | undefined {
  return ctx.actorId ? { scope: 'user', id: ctx.actorId } : undefined
}
