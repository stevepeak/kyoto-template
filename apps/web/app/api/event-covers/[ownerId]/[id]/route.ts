import { eq, schema } from '@app/db'

import { requestIsBandMember } from '@/lib/band-access'
import { getDb } from '@/lib/db'
import { eventCovers } from '@/lib/event-covers'

/**
 * Serves an event's banner, or an asset's own image, to its band's members, and to anyone once the
 * event is live — its public page and link previews show it. `ownerId` is
 * only the key's prefix (a band id; a user id on older covers).
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ ownerId: string; id: string }> },
) {
  const { ownerId, id } = await params
  const db = getDb()
  const url = `/api/event-covers/${ownerId}/${id}`
  const events = [
    ...(await db
      .select({ bandId: schema.event.bandId, isLive: schema.event.isLive })
      .from(schema.event)
      .where(eq(schema.event.coverUrl, url))),
    // An asset's own image (link preview, Instagram post, …).
    ...(await db
      .select({ bandId: schema.event.bandId, isLive: schema.event.isLive })
      .from(schema.eventAssetImage)
      .innerJoin(
        schema.event,
        eq(schema.event.id, schema.eventAssetImage.eventId),
      )
      .where(eq(schema.eventAssetImage.url, url))),
  ]
  const live = events.some((event) => event.isLive)
  const [first] = events
  if (
    !live &&
    (!first || !(await requestIsBandMember({ req, db, bandId: first.bandId })))
  ) {
    return new Response('Not found', { status: 404 })
  }
  const response = await eventCovers.serve(`${ownerId}/${id}`)
  // A live cover is public; a day's cache keeps it from outliving the event
  // going back to draft by long.
  response.headers.set(
    'Cache-Control',
    live ? 'public, max-age=86400' : 'private, max-age=31536000, immutable',
  )
  return response
}
