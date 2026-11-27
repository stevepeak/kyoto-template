import { and, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { eventCovers } from '@/lib/event-covers'
import { readSessionUser } from '@/lib/session'

/**
 * Serves an event's banner to its owner, and to anyone once the event is
 * live — its public page and link previews show it.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ userId: string; id: string }> },
) {
  const { userId, id } = await params
  const db = getDb()
  const [live] = await db
    .select({ id: schema.event.id })
    .from(schema.event)
    .where(
      and(
        eq(schema.event.coverUrl, `/api/event-covers/${userId}/${id}`),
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
  const response = await eventCovers.serve(`${userId}/${id}`)
  // A live cover is public; a day's cache keeps it from outliving the event
  // going back to draft by long.
  response.headers.set(
    'Cache-Control',
    live ? 'public, max-age=86400' : 'private, max-age=31536000, immutable',
  )
  return response
}
