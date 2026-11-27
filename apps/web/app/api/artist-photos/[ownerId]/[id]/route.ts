import { and, eq, schema } from '@app/db'

import { artistPhotos } from '@/lib/artist-photos'
import { getDb } from '@/lib/db'
import { readSessionUser } from '@/lib/session'

/**
 * Serves an artist's avatar to its owner, and to anyone while the artist is
 * billed on a live event's public page.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ userId: string; id: string }> },
) {
  const { userId, id } = await params
  const db = getDb()
  const [live] = await db
    .select({ id: schema.artist.id })
    .from(schema.artist)
    .innerJoin(
      schema.eventArtist,
      eq(schema.eventArtist.artistId, schema.artist.id),
    )
    .innerJoin(schema.event, eq(schema.event.id, schema.eventArtist.eventId))
    .where(
      and(
        eq(schema.artist.photoUrl, `/api/artist-photos/${userId}/${id}`),
        eq(schema.event.isLive, true),
      ),
    )
    .limit(1)
  if (!live) {
    const user = await readSessionUser(req, db)
    if (!user || user.id !== userId) {
      return new Response('Not found', { status: 404 })
    }
  }
  const response = await artistPhotos.serve(`${userId}/${id}`)
  response.headers.set(
    'Cache-Control',
    live ? 'public, max-age=86400' : 'private, max-age=31536000, immutable',
  )
  return response
}
