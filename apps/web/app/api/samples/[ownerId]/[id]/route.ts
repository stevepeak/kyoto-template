import { and, eq, schema } from '@app/db'

import { requestIsBandMember } from '@/lib/band-access'
import { getDb } from '@/lib/db'
import { samples } from '@/lib/samples'

/** `ownerId` is only the key's prefix (a band id; a user id on older files). */
type Params = { params: Promise<{ ownerId: string; id: string }> }

/** The sample's key and band, when the caller is a member of that band. */
async function memberKey(req: Request, { params }: Params) {
  const { ownerId, id } = await params
  const key = `${ownerId}/${id}`
  const db = getDb()
  const [row] = await db
    .select({ bandId: schema.sample.bandId })
    .from(schema.sample)
    .where(eq(schema.sample.r2Key, key))
    .limit(1)
  if (!row || !(await requestIsBandMember({ req, db, bandId: row.bandId }))) {
    return null
  }
  return { key, bandId: row.bandId }
}

/** Streams a sample's WAV back to its band's members. */
export async function GET(req: Request, ctx: Params) {
  const found = await memberKey(req, ctx)
  if (!found) return new Response('Not found', { status: 404 })
  const res = await samples.serve(found.key)
  // Private: samples are only for the band's members, so no shared caches.
  res.headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  return res
}

/** Deletes a sample: its row and its audio. */
export async function DELETE(req: Request, ctx: Params) {
  const found = await memberKey(req, ctx)
  if (!found) return new Response('Not found', { status: 404 })
  const { key, bandId } = found
  await getDb()
    .delete(schema.sample)
    .where(and(eq(schema.sample.r2Key, key), eq(schema.sample.bandId, bandId)))
  await samples.bucket().delete(key)
  return new Response(null, { status: 204 })
}
