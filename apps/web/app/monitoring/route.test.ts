import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'

import { POST } from './route'

const DSN = 'https://abc123@o42.ingest.us.sentry.io/4507'

function envelope(dsn: string): Request {
  return new Request('https://app.test/monitoring', {
    method: 'POST',
    body: `${JSON.stringify({ dsn })}\n{"type":"event"}\n{}`,
  })
}

describe('POST /monitoring', () => {
  const realFetch = globalThis.fetch
  const forwarded = mock(() =>
    Promise.resolve(new Response(null, { status: 200 })),
  )

  beforeEach(() => {
    forwarded.mockClear()
    globalThis.fetch = forwarded as unknown as typeof fetch
    process.env.NEXT_PUBLIC_SENTRY_DSN = DSN
  })

  afterEach(() => {
    globalThis.fetch = realFetch
    delete process.env.NEXT_PUBLIC_SENTRY_DSN
  })

  test("forwards an envelope addressed to this app's DSN", async () => {
    const response = await POST(envelope(DSN))

    expect(response.status).toBe(200)
    expect(forwarded).toHaveBeenCalledTimes(1)
    const [url] = forwarded.mock.calls[0] as unknown as [string]
    expect(url).toBe('https://o42.ingest.us.sentry.io/api/4507/envelope/')
  })

  test('rejects an envelope for another DSN', async () => {
    const response = await POST(envelope('https://x@o1.ingest.sentry.io/1'))

    expect(response.status).toBe(400)
    expect(forwarded).not.toHaveBeenCalled()
  })

  test('rejects a body that is not an envelope', async () => {
    const response = await POST(
      new Request('https://app.test/monitoring', {
        method: 'POST',
        body: 'not json',
      }),
    )

    expect(response.status).toBe(400)
    expect(forwarded).not.toHaveBeenCalled()
  })

  test('is off when no DSN is configured', async () => {
    delete process.env.NEXT_PUBLIC_SENTRY_DSN

    const response = await POST(envelope(DSN))

    expect(response.status).toBe(404)
    expect(forwarded).not.toHaveBeenCalled()
  })
})
