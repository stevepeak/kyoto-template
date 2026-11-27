import { describe, expect, test } from 'bun:test'

import {
  type SampleUpload,
  signSampleUploadToken,
  verifySampleUploadToken,
} from './sample-upload-token'

const secret = 'test-secret'
const upload: SampleUpload = {
  bandId: 'b-1',
  instrumentId: 'i-1',
  sampleId: 's-1',
  label: { kind: 'chord', chord: 'Am' },
  expiresAt: 2_000,
}

describe('sample upload token', () => {
  test('round-trips until it expires', async () => {
    const token = await signSampleUploadToken({ upload, secret })
    expect(
      await verifySampleUploadToken({ token, secret, now: 1_000 }),
    ).toEqual(upload)
    expect(
      await verifySampleUploadToken({ token, secret, now: 2_000 }),
    ).toBeNull()
  })

  test('rejects a tampered token or another secret', async () => {
    const token = await signSampleUploadToken({ upload, secret })
    const [, sig] = token.split('.')
    const forged = await signSampleUploadToken({
      upload: { ...upload, bandId: 'b-2' },
      secret,
    })
    const [forgedBody] = forged.split('.')
    for (const bad of [`${forgedBody}.${sig}`, 'nope', `${token}.x`]) {
      expect(
        await verifySampleUploadToken({ token: bad, secret, now: 1_000 }),
      ).toBeNull()
    }
    expect(
      await verifySampleUploadToken({ token, secret: 'other', now: 1_000 }),
    ).toBeNull()
  })
})
