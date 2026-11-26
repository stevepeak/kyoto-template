import { sampleLabelColumns, sampleLabelSchema } from '@app/api'
import { and, eq, schema } from '@app/db'
import { z } from 'zod'

import { getDb } from '@/lib/db'
import { samples } from '@/lib/samples'
import { readSessionUser } from '@/lib/session'

const fieldsSchema = z.object({
  instrumentId: z.string().min(1),
  durationMs: z.coerce.number().int().min(1).max(120_000),
  /** JSON: what the sample is (see `sampleLabelSchema`). */
  label: z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value) as unknown
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Invalid label' })
        return z.NEVER
      }
    })
    .pipe(sampleLabelSchema),
})

/**
 * Saves a recorded sample onto one of the user's instruments: the WAV in
 * `file` goes to R2, and a `sample` row records what it is. Relabelling it
 * later goes through tRPC (`samples.update`).
 */
export async function POST(req: Request) {
  const db = getDb()
  const user = await readSessionUser(req, db)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  // `readFile` consumes the body, so read the other fields off a clone.
  const form = await req
    .clone()
    .formData()
    .catch(() => null)
  const fields = fieldsSchema.safeParse({
    instrumentId: form?.get('instrumentId'),
    durationMs: form?.get('durationMs'),
    label: form?.get('label'),
  })
  if (!fields.success) {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }
  const { instrumentId, durationMs, label } = fields.data
  const [owned] = await db
    .select({ id: schema.instrument.id })
    .from(schema.instrument)
    .where(
      and(
        eq(schema.instrument.id, instrumentId),
        eq(schema.instrument.userId, user.id),
      ),
    )
    .limit(1)
  if (!owned) return Response.json({ error: 'Not found' }, { status: 404 })

  const upload = await samples.readFile(req)
  if ('error' in upload) return upload.error

  const { key } = await samples.put(user.id, upload.file)
  const id = crypto.randomUUID()
  await db.insert(schema.sample).values({
    ...sampleLabelColumns(label),
    id,
    userId: user.id,
    instrumentId,
    r2Key: key,
    durationMs,
    createdAt: new Date(),
  })
  return Response.json({ id })
}
