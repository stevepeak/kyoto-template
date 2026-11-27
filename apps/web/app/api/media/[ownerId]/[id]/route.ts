import { and, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { readSessionUser } from '@/lib/session'
import { songMedia } from '@/lib/song-media'

type Params = { params: Promise<{ userId: string; id: string }> }

/** The signed-in user's key for this URL, or null when it isn't theirs. */
async function ownKey(req: Request, { params }: Params) {
  const { userId, id } = await params
  const user = await readSessionUser(req, getDb())
  if (!user || user.id !== userId) return null
  return `${userId}/${id}`
}

/**
 * Streams a song's file back to its owner. Honours `Range`, so audio and
 * video can seek without downloading the whole file.
 */
export async function GET(req: Request, ctx: Params) {
  const key = await ownKey(req, ctx)
  if (!key) return new Response('Not found', { status: 404 })
  const bucket = songMedia.bucket()
  const hasRange = req.headers.has('range')
  const object = await bucket.get(
    key,
    hasRange ? { range: req.headers } : undefined,
  )
  if (!object) return new Response('Not found', { status: 404 })

  const headers = new Headers({
    'Content-Type':
      object.httpMetadata?.contentType ?? 'application/octet-stream',
    // Private: files are only for their owner, so no shared caches.
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    ETag: object.httpEtag,
  })
  const range = object.range
  if (hasRange && range && 'offset' in range) {
    const offset = range.offset ?? 0
    const length = range.length ?? object.size - offset
    headers.set(
      'Content-Range',
      `bytes ${offset}-${offset + length - 1}/${object.size}`,
    )
    headers.set('Content-Length', String(length))
    return new Response(object.body, { status: 206, headers })
  }
  headers.set('Content-Length', String(object.size))
  return new Response(object.body, { headers })
}

/** Deletes a song's file: its row, then the object. */
export async function DELETE(req: Request, ctx: Params) {
  const key = await ownKey(req, ctx)
  if (!key) return new Response('Not found', { status: 404 })
  const { userId } = await ctx.params
  await getDb()
    .delete(schema.songMedia)
    .where(
      and(eq(schema.songMedia.r2Key, key), eq(schema.songMedia.userId, userId)),
    )
  await songMedia.bucket().delete(key)
  return new Response(null, { status: 204 })
}
