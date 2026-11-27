import { and, asc, type DB, eq, schema } from '@app/db'

export const BAND_ROLES = ['owner', 'admin', 'member'] as const
export type BandRole = (typeof BAND_ROLES)[number]

/** The band a request works in, as `bandProcedure` narrows `ctx.band`. */
export interface Band {
  readonly id: string
  readonly slug: string
  readonly name: string
  readonly role: BandRole
}

function asRole(role: string): BandRole {
  // Better Auth stores several roles comma-separated; the strongest wins.
  const roles = role.split(',').map((r) => r.trim())
  return BAND_ROLES.find((r) => roles.includes(r)) ?? 'member'
}

/** Every band `userId` belongs to, oldest membership first. */
export async function listBands(args: {
  db: DB
  userId: string
}): Promise<Band[]> {
  const rows = await args.db
    .select({
      id: schema.band.id,
      slug: schema.band.slug,
      name: schema.band.name,
      role: schema.member.role,
    })
    .from(schema.member)
    .innerJoin(schema.band, eq(schema.band.id, schema.member.organizationId))
    .where(eq(schema.member.userId, args.userId))
    .orderBy(asc(schema.member.createdAt))
  return rows.map((row) => ({ ...row, role: asRole(row.role) }))
}

/** `preferredBandId` when it's one of `bands`, else the first; `null` for none. */
export function pickBand(args: {
  bands: readonly Band[]
  preferredBandId?: string | null
}): Band | null {
  return (
    args.bands.find((b) => b.id === args.preferredBandId) ??
    args.bands[0] ??
    null
  )
}

/**
 * The band `userId` works in: `preferredBandId` (the session's active band)
 * when they're still a member of it, else the band they joined first. `null`
 * when they belong to none yet.
 */
export async function resolveBand(args: {
  db: DB
  userId: string
  preferredBandId?: string | null
}): Promise<Band | null> {
  const bands = await listBands({ db: args.db, userId: args.userId })
  return pickBand({ bands, preferredBandId: args.preferredBandId })
}

/** Whether `userId` is a member of `bandId`. */
export async function isBandMember(args: {
  db: DB
  userId: string
  bandId: string
}): Promise<boolean> {
  const [row] = await args.db
    .select({ id: schema.member.id })
    .from(schema.member)
    .where(
      and(
        eq(schema.member.userId, args.userId),
        eq(schema.member.organizationId, args.bandId),
      ),
    )
    .limit(1)
  return Boolean(row)
}

/** The band with this handle, or `null`. */
export async function findBandByHandle(args: {
  db: DB
  handle: string
}): Promise<{ id: string; slug: string; name: string } | null> {
  const [row] = await args.db
    .select({
      id: schema.band.id,
      slug: schema.band.slug,
      name: schema.band.name,
    })
    .from(schema.band)
    .where(eq(schema.band.slug, args.handle.toLowerCase()))
    .limit(1)
  return row ?? null
}
