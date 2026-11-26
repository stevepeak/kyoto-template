import { sampleLabelColumns } from '@app/api'
import { and, type DB, eq, schema } from '@app/db'

import { samples } from './samples'
import { wavDurationMs } from './songbook/sample-audio'
import { verifySampleUploadToken } from './sample-upload-token'

/** The longest sample `POST /api/samples` accepts, too. */
const MAX_DURATION_MS = 120_000

function error(message: string, status: number): Response {
  return Response.json({ error: message }, { status })
}

/**
 * Takes the WAV for a sample promised by a signed upload link (see
 * `sample-upload-token.ts`): checks it, stores it under the user's prefix and
 * inserts the `sample` row. `store` is the R2 write, swapped out in tests.
 */
export async function receiveSampleUpload(args: {
  req: Request
  token: string
  db: DB
  store?: (args: { userId: string; bytes: ArrayBuffer }) => Promise<string>
}): Promise<Response> {
  const { db } = args
  const upload = await verifySampleUploadToken({ token: args.token })
  if (!upload) return error('This upload link is invalid or expired', 403)

  const [instrument] = await db
    .select({ id: schema.instrument.id })
    .from(schema.instrument)
    .where(
      and(
        eq(schema.instrument.id, upload.instrumentId),
        eq(schema.instrument.userId, upload.userId),
      ),
    )
    .limit(1)
  if (!instrument) return error('The instrument is gone', 404)

  const [taken] = await db
    .select({ id: schema.sample.id })
    .from(schema.sample)
    .where(eq(schema.sample.id, upload.sampleId))
    .limit(1)
  if (taken) return error('This upload link has been used', 409)

  const declared = Number(args.req.headers.get('content-length') ?? 0)
  if (declared > samples.maxBytes) return error('File is too large', 413)
  const bytes = await args.req.arrayBuffer()
  if (bytes.byteLength > samples.maxBytes) {
    return error('File is too large', 413)
  }
  const durationMs = wavDurationMs(bytes)
  if (durationMs === null) return error('Use a WAV file', 415)
  if (durationMs < 1 || durationMs > MAX_DURATION_MS) {
    return error('A sample must be between 1 ms and 2 minutes long', 400)
  }

  const store = args.store ?? storeInR2
  const r2Key = await store({ userId: upload.userId, bytes })
  await db.insert(schema.sample).values({
    ...sampleLabelColumns(upload.label),
    id: upload.sampleId,
    userId: upload.userId,
    instrumentId: upload.instrumentId,
    r2Key,
    durationMs,
    createdAt: new Date(),
  })
  return Response.json({ id: upload.sampleId, durationMs }, { status: 201 })
}

async function storeInR2(args: {
  userId: string
  bytes: ArrayBuffer
}): Promise<string> {
  const file = new File([args.bytes], 'sample.wav', { type: 'audio/wav' })
  const { key } = await samples.put(args.userId, file)
  return key
}
