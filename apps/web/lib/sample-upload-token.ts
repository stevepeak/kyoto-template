import { sampleLabelSchema, type SampleLabel } from '@app/api'
import { z } from 'zod'

import { fromBase64Url, toBase64Url } from './base64url'
import { cfVar } from './cf-env'

// Signed links for uploading one sample's audio: `<payload>.<hmac>`, both
// base64url. The app MCP's `create_sample` hands one out, and
// `PUT /api/sample-uploads/<token>` takes the WAV. An assistant can't carry
// megabytes of audio in a tool call, but it can `curl` a file to a URL.
//
// The token is the only credential, so it's short-lived and names the sample
// id it creates: a second upload with it finds that id taken.

export type SampleUpload = {
  /** The band whose instrument gets the sample. */
  bandId: string
  instrumentId: string
  /** The id the new `sample` row gets. */
  sampleId: string
  label: SampleLabel
  /** Epoch ms; the link stops working after this. */
  expiresAt: number
}

/** Long enough to find the file and run `curl`. */
export const SAMPLE_UPLOAD_TTL_MS = 10 * 60 * 1000

const payloadSchema = z.object({
  b: z.string(),
  i: z.string(),
  s: z.string(),
  l: sampleLabelSchema,
  e: z.number(),
})

const encoder = new TextEncoder()

/** Signs with the auth secret — one less secret to provision. */
function uploadSecret(): string {
  const secret = cfVar('BETTER_AUTH_SECRET')
  if (!secret) throw new Error('BETTER_AUTH_SECRET is not set')
  return secret
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'raw',
    // Domain-separated, so this key never verifies anything else signed with
    // the same secret.
    encoder.encode(`sample-upload:${secret}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function signSampleUploadToken(args: {
  upload: SampleUpload
  secret?: string
}): Promise<string> {
  const { upload } = args
  const body = toBase64Url(
    encoder.encode(
      JSON.stringify({
        b: upload.bandId,
        i: upload.instrumentId,
        s: upload.sampleId,
        l: upload.label,
        e: upload.expiresAt,
      }),
    ),
  )
  const sig = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(args.secret ?? uploadSecret()),
    encoder.encode(body),
  )
  return `${body}.${toBase64Url(new Uint8Array(sig))}`
}

/** The upload, or null for a malformed, tampered or expired token. */
export async function verifySampleUploadToken(args: {
  token: string
  secret?: string
  now?: number
}): Promise<SampleUpload | null> {
  const [body, sig, extra] = args.token.split('.')
  if (!body || !sig || extra !== undefined) return null
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(args.secret ?? uploadSecret()),
      fromBase64Url(sig),
      encoder.encode(body),
    )
    if (!valid) return null
    const payload = payloadSchema.safeParse(
      JSON.parse(new TextDecoder().decode(fromBase64Url(body))),
    )
    if (!payload.success) return null
    if (payload.data.e <= (args.now ?? Date.now())) return null
    return {
      bandId: payload.data.b,
      instrumentId: payload.data.i,
      sampleId: payload.data.s,
      label: payload.data.l,
      expiresAt: payload.data.e,
    }
  } catch {
    // Not base64, or not JSON: not a token we issued.
    return null
  }
}
