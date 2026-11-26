import { and, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { samples } from '@/lib/samples'
import { readSessionUser } from '@/lib/session'

type Params = { params: Promise<{ userId: string; id: string }> }

/** The signed-in user's key for this URL, or null when it isn't theirs. */
async function ownKey(req: Request, { params }: Params) {
  const { userId, id } = await params
  const user = await readSessionUser(req, getDb())
  if (!user || user.id !== userId) return null
  return `${userId}/${id}`
}

/** Streams a sample's WAV back to its owner. */
export async function GET(req: Request, ctx: Params) {
  const key = await ownKey(req, ctx)
  if (!key) return new Response('Not found', { status: 404 })
  const res = await samples.serve(key)
  // Private: samples are only for their owner, so no shared caches.
  res.headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  return res
}

/** Deletes a sample: its row and its audio. */
export async function DELETE(req: Request, ctx: Params) {
  const key = await ownKey(req, ctx)
  if (!key) return new Response('Not found', { status: 404 })
  const { userId } = await ctx.params
  await getDb()
    .delete(schema.sample)
    .where(and(eq(schema.sample.r2Key, key), eq(schema.sample.userId, userId)))
  await samples.bucket().delete(key)
  return new Response(null, { status: 204 })
}
