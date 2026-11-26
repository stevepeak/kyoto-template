import { describe, expect, test } from 'bun:test'

import {
  encodeWav,
  findSoundBounds,
  peaks,
  toMono,
  trim,
  wavDurationMs,
} from './sample-audio'

describe('toMono', () => {
  test('averages channels', () => {
    const mono = toMono([
      new Float32Array([1, 0.5]),
      new Float32Array([0, 0.5]),
    ])
    expect([...mono]).toEqual([0.5, 0.5])
  })
})

describe('findSoundBounds', () => {
  test('skips the silence either side', () => {
    const samples = new Float32Array(100)
    samples.fill(0.5, 20, 60)
    expect(findSoundBounds({ samples, sampleRate: 100, padS: 0 })).toEqual({
      start: 0.2,
      end: 0.6,
    })
  })

  test('keeps everything when it is all quiet', () => {
    const samples = new Float32Array(100)
    expect(findSoundBounds({ samples, sampleRate: 100 })).toEqual({
      start: 0,
      end: 1,
    })
  })
})

describe('trim', () => {
  test('cuts out the range and fades its edges', () => {
    const samples = new Float32Array(10_000).fill(1)
    const cut = trim({ samples, sampleRate: 1_000, start: 0.25, end: 0.75 })
    expect(cut.length).toBe(5_000)
    expect(cut[0]).toBe(0)
    expect(cut[2_500]).toBe(1)
    expect(cut[cut.length - 1]).toBeLessThan(1)
  })
})

describe('peaks', () => {
  test('is the loudest level per bucket', () => {
    const samples = new Float32Array([0.1, -0.9, 0.2, 0.3])
    expect(peaks({ samples, buckets: 2 }).map((p) => +p.toFixed(1))).toEqual([
      0.9, 0.3,
    ])
  })
})

describe('encodeWav', () => {
  test('writes a mono 16-bit header and samples', () => {
    const wav = new DataView(
      encodeWav({ samples: new Float32Array([1, -1]), sampleRate: 44_100 }),
    )
    expect(wav.byteLength).toBe(48)
    expect(wav.getUint32(24, true)).toBe(44_100)
    expect(wav.getUint16(22, true)).toBe(1)
    expect(wav.getInt16(44, true)).toBe(0x7fff)
    expect(wav.getInt16(46, true)).toBe(-0x8000)
  })
})

describe('wavDurationMs', () => {
  test('reads the length from the header', () => {
    const wav = encodeWav({
      samples: new Float32Array(22_050),
      sampleRate: 44_100,
    })
    expect(wavDurationMs(wav)).toBe(500)
  })

  test('is null for anything but a WAV file', () => {
    expect(
      wavDurationMs(new TextEncoder().encode('ID3 not a wav').buffer),
    ).toBe(null)
    expect(wavDurationMs(new ArrayBuffer(0))).toBeNull()
  })
})
