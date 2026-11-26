import { getDb } from '@/lib/db'
import { eventCovers } from '@/lib/event-covers'
import { readSessionUser } from '@/lib/session'

/**
 * Serves an event's banner to its owner.
 * TODO: public, once events have a public page.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ userId: string; id: string }> },
) {
  const { userId, id } = await params
  const user = await readSessionUser(req, getDb())
  if (!user || user.id !== userId) {
    return new Response('Not found', { status: 404 })
  }
  const response = await eventCovers.serve(`${userId}/${id}`)
  // Private: only for its owner, so no shared caches.
  response.headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  return response
}
