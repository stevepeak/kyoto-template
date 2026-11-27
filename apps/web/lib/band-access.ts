import { type Band, isBandMember, resolveBand } from '@app/api'
import { and, type DB, eq, gt, schema } from '@app/db'

import { readSessionUser } from './session'

/** Whether the request's user (session or API key) is a member of `bandId`. */
export async function requestIsBandMember(args: {
  req: Request
  db: DB
  bandId: string
}): Promise<boolean> {
  const user = await readSessionUser(args.req, args.db)
  if (!user) return false
  return await isBandMember({
    db: args.db,
    userId: user.id,
    bandId: args.bandId,
  })
}

/**
 * The band the request's user works in — as `bandProcedure` resolves it —
 * or `null` when signed out or not in a band yet.
 */
export async function readRequestBand(args: {
  req: Request
  db: DB
}): Promise<Band | null> {
  const user = await readSessionUser(args.req, args.db)
  if (!user) return null
  return await resolveBand({
    db: args.db,
    userId: user.id,
    preferredBandId: user.activeBandId,
  })
}

/**
 * What onboarding needs: whether `user` already has a band, and the open
 * invites to their address.
 */
export async function readOnboarding(args: {
  db: DB
  user: { id: string; email: string }
}): Promise<{
  hasBand: boolean
  invites: { id: string; bandName: string }[]
}> {
  const band = await resolveBand({ db: args.db, userId: args.user.id })
  if (band) return { hasBand: true, invites: [] }
  const invites = await args.db
    .select({ id: schema.invitation.id, bandName: schema.band.name })
    .from(schema.invitation)
    .innerJoin(
      schema.band,
      eq(schema.band.id, schema.invitation.organizationId),
    )
    .where(
      and(
        eq(schema.invitation.email, args.user.email.toLowerCase()),
        eq(schema.invitation.status, 'pending'),
        gt(schema.invitation.expiresAt, new Date()),
      ),
    )
  return { hasBand: false, invites }
}

/** Whether `userId` is in any band yet — the app needs one. */
export async function userHasBand(args: {
  db: DB
  userId: string
}): Promise<boolean> {
  return (await resolveBand(args)) !== null
}
