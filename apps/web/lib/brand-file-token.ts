import { z } from 'zod'

import { fromBase64Url, toBase64Url } from './base64url'
import { cfVar } from './cf-env'

// Signed links for downloading one brand-kit image without a session:
// `?token=<payload>.<hmac>`, both base64url. The app MCP's `get_brand_kit`
// hands them out, so an assistant can `curl` the band's logo onto a flyer.
// The token names the file's R2 key and expires.

/** Long enough to fetch the files while making a flyer. */
export const BRAND_FILE_TTL_MS = 60 * 60 * 1000

const payloadSchema = z.object({ k: z.string(), e: z.number() })

const encoder = new TextEncoder()

function secret(): string {
  const value = cfVar('BETTER_AUTH_SECRET')
  if (!value) throw new Error('BETTER_AUTH_SECRET is not set')
  return value
}

async function hmacKey(value: string): Promise<CryptoKey> {
  return await crypto.subtle.importKey(
    'raw',
    // Domain-separated from every other token signed with this secret.
    encoder.encode(`brand-file:${value}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function signBrandFileToken(args: {
  key: string
  expiresAt: number
  secret?: string
}): Promise<string> {
  const body = toBase64Url(
    encoder.encode(JSON.stringify({ k: args.key, e: args.expiresAt })),
  )
  const sig = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(args.secret ?? secret()),
    encoder.encode(body),
  )
  return `${body}.${toBase64Url(new Uint8Array(sig))}`
}

/** Whether `token` grants `key` right now. */
export async function verifyBrandFileToken(args: {
  token: string
  key: string
  secret?: string
  now?: number
}): Promise<boolean> {
  const [body, sig, extra] = args.token.split('.')
  if (!body || !sig || extra !== undefined) return false
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(args.secret ?? secret()),
      fromBase64Url(sig),
      encoder.encode(body),
    )
    if (!valid) return false
    const payload = payloadSchema.safeParse(
      JSON.parse(new TextDecoder().decode(fromBase64Url(body))),
    )
    return (
      payload.success &&
      payload.data.k === args.key &&
      payload.data.e > (args.now ?? Date.now())
    )
  } catch {
    return false
  }
}
