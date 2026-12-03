import { describe, expect, test } from 'bun:test'

import { signBrandFileToken, verifyBrandFileToken } from './brand-file-token'

const secret = 'test-secret'
const key = 'b-1/abc'

describe('brand file tokens', () => {
  test('grant their own file until they expire', async () => {
    const token = await signBrandFileToken({ key, expiresAt: 2000, secret })
    expect(await verifyBrandFileToken({ token, key, secret, now: 1000 })).toBe(
      true,
    )
    expect(await verifyBrandFileToken({ token, key, secret, now: 2000 })).toBe(
      false,
    )
  })

  test('grant no other file, and fail when tampered or signed elsewhere', async () => {
    const token = await signBrandFileToken({ key, expiresAt: 2000, secret })
    const now = 1000
    expect(
      await verifyBrandFileToken({ token, key: 'b-1/other', secret, now }),
    ).toBe(false)
    expect(
      await verifyBrandFileToken({ token: `${token}x`, key, secret, now }),
    ).toBe(false)
    expect(
      await verifyBrandFileToken({ token, key, secret: 'other', now }),
    ).toBe(false)
  })
})
