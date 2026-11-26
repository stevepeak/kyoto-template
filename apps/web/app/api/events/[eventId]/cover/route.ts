import { and, type DB, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { eventCovers } from '@/lib/event-covers'
import { readSessionUser } from '@/lib/session'

type Params = { params: Promise<{ eventId: string }> }

/** The caller's event and its current cover, or null when it isn't theirs. */
async function ownEvent(args: { req: Request; db: DB; eventId: string }) {
  const user = await readSessionUser(args.req, args.db)
  if (!user) return null
  const [event] = await args.db
    .select({ coverUrl: schema.event.coverUrl })
    .from(schema.event)
    .where(
      and(eq(schema.event.id, args.eventId), eq(schema.event.userId, user.id)),
    )
    .limit(1)
  return event ? { userId: user.id, coverUrl: event.coverUrl } : null
}

/** Replaces the event's cover: deletes the old image once the row is updated. */
async function setCover(args: {
  db: DB
  eventId: string
  coverUrl: string | null
  previous: string | null
}): Promise<void> {
  await args.db
    .update(schema.event)
    .set({ coverUrl: args.coverUrl })
    .where(eq(schema.event.id, args.eventId))
  const oldKey = eventCovers.keyFromUrl(args.previous)
  if (oldKey) await eventCovers.bucket().delete(oldKey)
}

/** Uploads an image (`file`) as the event's banner and returns its URL. */
export async function POST(req: Request, { params }: Params) {
  const { eventId } = await params
  const db = getDb()
  const event = await ownEvent({ req, db, eventId })
  if (!event) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await eventCovers.readFile(req)
  if ('error' in upload) return upload.error
  const { url } = await eventCovers.put(event.userId, upload.file)
  await setCover({ db, eventId, coverUrl: url, previous: event.coverUrl })
  return Response.json({ url })
}

/** Removes the event's banner. */
export async function DELETE(req: Request, { params }: Params) {
  const { eventId } = await params
  const db = getDb()
  const event = await ownEvent({ req, db, eventId })
  if (!event) return Response.json({ error: 'Not found' }, { status: 404 })

  await setCover({ db, eventId, coverUrl: null, previous: event.coverUrl })
  return new Response(null, { status: 204 })
}
