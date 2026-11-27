import { and, eq, schema } from '@app/db'

import { artistPhotos } from '@/lib/artist-photos'
import { requestIsBandMember } from '@/lib/band-access'
import { getDb } from '@/lib/db'

/**
 * Serves an artist's avatar to their band's members, and to anyone while the
 * artist is billed on a live event's public page. `ownerId` is only the key's
 * prefix (a band id; a user id on older photos).
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ ownerId: string; id: string }> },
) {
  const { ownerId, id } = await params
  const photoUrl = `/api/artist-photos/${ownerId}/${id}`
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
      and(eq(schema.artist.photoUrl, photoUrl), eq(schema.event.isLive, true)),
    )
    .limit(1)
  if (!live) {
    const [artist] = await db
      .select({ bandId: schema.artist.bandId })
      .from(schema.artist)
      .where(eq(schema.artist.photoUrl, photoUrl))
      .limit(1)
    if (
      !artist ||
      !(await requestIsBandMember({ req, db, bandId: artist.bandId }))
    ) {
      return new Response('Not found', { status: 404 })
    }
  }
  const response = await artistPhotos.serve(`${ownerId}/${id}`)
  response.headers.set(
    'Cache-Control',
    live ? 'public, max-age=86400' : 'private, max-age=31536000, immutable',
  )
  return response
}
