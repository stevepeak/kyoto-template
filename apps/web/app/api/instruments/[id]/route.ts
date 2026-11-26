import { and, eq, schema } from '@app/db'

import { getDb } from '@/lib/db'
import { samples } from '@/lib/samples'
import { readSessionUser } from '@/lib/session'

/** Deletes an instrument with its samples — their rows and their audio. */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const db = getDb()
  const user = await readSessionUser(req, db)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const owned = and(
    eq(schema.instrument.id, id),
    eq(schema.instrument.userId, user.id),
  )
  const [instrument] = await db
    .select({ id: schema.instrument.id })
    .from(schema.instrument)
    .where(owned)
    .limit(1)
  if (!instrument) return new Response('Not found', { status: 404 })

  const keys = await db
    .select({ r2Key: schema.sample.r2Key })
    .from(schema.sample)
    .where(eq(schema.sample.instrumentId, id))
  // Rows first: a sample row must never point at deleted audio.
  await db.delete(schema.instrument).where(owned)
  if (keys.length > 0) {
    await samples.bucket().delete(keys.map((k) => k.r2Key))
  }
  return new Response(null, { status: 204 })
}
