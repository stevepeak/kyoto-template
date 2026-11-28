import { z } from 'zod'

// The browser's Sentry events arrive here (`tunnel` in
// instrumentation-client.ts) and are forwarded to Sentry: same-origin for the
// CSP, and invisible to ad blockers. Only envelopes addressed to this app's
// own DSN are forwarded, so it can't be used as an open proxy.

const envelopeHeaderSchema = z.object({ dsn: z.string() })

export async function POST(request: Request): Promise<Response> {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return new Response(null, { status: 404 })

  // An envelope is newline-separated; its first line is a JSON header. The
  // rest may be binary (replays), so only that line is decoded.
  const body = new Uint8Array(await request.arrayBuffer())
  const headerEnd = body.indexOf(0x0a)
  const headerText = new TextDecoder().decode(
    headerEnd === -1 ? body : body.subarray(0, headerEnd),
  )
  const header = envelopeHeaderSchema.safeParse(safeJsonParse(headerText))
  if (!header.success || header.data.dsn !== dsn) {
    return new Response(null, { status: 400 })
  }

  const { host, pathname } = new URL(dsn)
  const response = await fetch(`https://${host}/api${pathname}/envelope/`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-sentry-envelope' },
    body,
  })
  return new Response(null, { status: response.status })
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
