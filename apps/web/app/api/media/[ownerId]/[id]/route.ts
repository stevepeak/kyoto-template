import { and, eq, schema } from '@app/db'

import { requestIsBandMember } from '@/lib/band-access'
import { getDb } from '@/lib/db'
import { songMedia } from '@/lib/song-media'

/** `ownerId` is only the key's prefix (a band id; a user id on older files). */
type Params = { params: Promise<{ ownerId: string; id: string }> }

/** The file's key and band, when the caller is a member of that band. */
async function memberKey(req: Request, { params }: Params) {
  const { ownerId, id } = await params
  const key = `${ownerId}/${id}`
  const db = getDb()
  const [row] = await db
    .select({ bandId: schema.songMedia.bandId })
    .from(schema.songMedia)
    .where(eq(schema.songMedia.r2Key, key))
    .limit(1)
  if (!row || !(await requestIsBandMember({ req, db, bandId: row.bandId }))) {
    return null
  }
  return { key, bandId: row.bandId }
}

/**
 * Streams a song's file back to its band's members. Honours `Range`, so audio and
 * video can seek without downloading the whole file.
 */
export async function GET(req: Request, ctx: Params) {
  const found = await memberKey(req, ctx)
  if (!found) return new Response('Not found', { status: 404 })
  const { key } = found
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
    // Private: files are only for the band's members, so no shared caches.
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
  const found = await memberKey(req, ctx)
  if (!found) return new Response('Not found', { status: 404 })
  const { key, bandId } = found
  await getDb()
    .delete(schema.songMedia)
    .where(
      and(eq(schema.songMedia.r2Key, key), eq(schema.songMedia.bandId, bandId)),
    )
  await songMedia.bucket().delete(key)
  return new Response(null, { status: 204 })
}
