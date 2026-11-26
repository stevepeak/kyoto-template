import type { SampleLabel } from '@app/api'
import { z } from 'zod'

import { encodeWav } from '@/lib/songbook/sample-audio'

const responseSchema = z.object({ id: z.string() })
const errorSchema = z.object({ error: z.string() })

/** Uploads trimmed audio as WAV to `POST /api/samples`, which stores it and
 * adds the `sample` row on the instrument. */
export async function saveSample(args: {
  samples: Float32Array
  sampleRate: number
  label: SampleLabel
  instrumentId: string
}): Promise<{ id: string } | { error: string }> {
  const wav = encodeWav({ samples: args.samples, sampleRate: args.sampleRate })
  const body = new FormData()
  body.append('file', new File([wav], 'sample.wav', { type: 'audio/wav' }))
  body.append('label', JSON.stringify(args.label))
  body.append('instrumentId', args.instrumentId)
  body.append(
    'durationMs',
    String(
      Math.max(1, Math.round((args.samples.length / args.sampleRate) * 1000)),
    ),
  )
  const res = await fetch('/api/samples', { method: 'POST', body }).catch(
    () => null,
  )
  if (!res) return { error: 'Upload failed — check your connection' }
  const json: unknown = await res.json().catch(() => null)
  if (res.ok) {
    const ok = responseSchema.safeParse(json)
    if (ok.success) return ok.data
  }
  const failed = errorSchema.safeParse(json)
  return { error: failed.success ? failed.data.error : 'Upload failed' }
}
