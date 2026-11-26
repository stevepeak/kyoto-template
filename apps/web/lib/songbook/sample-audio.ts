// Turning a recording into a sample: mix to mono, find where the sound is,
// cut it out with short fades, and encode it as 16-bit WAV for R2. Pure
// functions over raw PCM (`Float32Array`, -1…1) so they run anywhere.

/** Fades at the cut edges, so a trimmed sample doesn't click. */
const FADE_S = 0.005

/** Averages the channels into one. */
export function toMono(channels: Float32Array[]): Float32Array {
  const [first] = channels
  if (!first || channels.length === 1) return first ?? new Float32Array()
  const mono = new Float32Array(first.length)
  for (const channel of channels) {
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] ?? 0
  }
  for (let i = 0; i < mono.length; i++) mono[i] /= channels.length
  return mono
}

/**
 * Where the sound starts and ends, as fractions of the recording (0–1):
 * the first and last moments louder than `threshold`, with a little `padS`
 * either side. The whole recording when it's all quieter than that.
 */
export function findSoundBounds(args: {
  samples: Float32Array
  sampleRate: number
  threshold?: number
  padS?: number
}): { start: number; end: number } {
  const { samples, sampleRate, threshold = 0.02, padS = 0.02 } = args
  let first = -1
  let last = -1
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) >= threshold) {
      if (first === -1) first = i
      last = i
    }
  }
  if (first === -1 || samples.length === 0) return { start: 0, end: 1 }
  const pad = Math.round(padS * sampleRate)
  return {
    start: Math.max(0, first - pad) / samples.length,
    end: Math.min(samples.length, last + 1 + pad) / samples.length,
  }
}

/** The part between `start` and `end` (fractions, 0–1), faded in and out. */
export function trim(args: {
  samples: Float32Array
  sampleRate: number
  start: number
  end: number
}): Float32Array {
  const { samples, sampleRate } = args
  const from = Math.floor(clamp01(args.start) * samples.length)
  const to = Math.max(from, Math.ceil(clamp01(args.end) * samples.length))
  const cut = samples.slice(from, to)
  const fade = Math.min(Math.round(FADE_S * sampleRate), cut.length / 2)
  for (let i = 0; i < fade; i++) {
    const gain = i / fade
    cut[i] *= gain
    cut[cut.length - 1 - i] *= gain
  }
  return cut
}

/** The loudest level in each of `buckets` slices, for drawing a waveform. */
export function peaks(args: {
  samples: Float32Array
  buckets: number
}): number[] {
  const { samples, buckets } = args
  const size = samples.length / buckets
  return Array.from({ length: buckets }, (_, b) => {
    let peak = 0
    const end = Math.min(samples.length, Math.floor((b + 1) * size))
    for (let i = Math.floor(b * size); i < end; i++) {
      peak = Math.max(peak, Math.abs(samples[i]))
    }
    return peak
  })
}

/** Mono 16-bit PCM WAV. */
export function encodeWav(args: {
  samples: Float32Array
  sampleRate: number
}): ArrayBuffer {
  const { samples, sampleRate } = args
  const dataBytes = samples.length * 2
  const view = new DataView(new ArrayBuffer(44 + dataBytes))
  const ascii = (at: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(at + i, text.charCodeAt(i))
    }
  }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + dataBytes, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // bytes per second
  view.setUint16(32, 2, true) // bytes per frame
  view.setUint16(34, 16, true) // bits per sample
  ascii(36, 'data')
  view.setUint32(40, dataBytes, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return view.buffer
}

/**
 * How long a WAV file plays, in milliseconds, read from its header; `null`
 * when `bytes` isn't a WAV file. Uploads from outside the browser (the app
 * MCP) are checked with this rather than trusting a duration they send.
 */
export function wavDurationMs(bytes: ArrayBuffer): number | null {
  const view = new DataView(bytes)
  const ascii = (at: number) => {
    if (at + 4 > view.byteLength) return ''
    return String.fromCharCode(
      view.getUint8(at),
      view.getUint8(at + 1),
      view.getUint8(at + 2),
      view.getUint8(at + 3),
    )
  }
  if (ascii(0) !== 'RIFF' || ascii(8) !== 'WAVE') return null

  let bytesPerSecond: number | null = null
  // Chunks follow the 12-byte header: a 4-byte id, a 4-byte size, the data
  // (padded to an even length).
  for (let at = 12; at + 8 <= view.byteLength;) {
    const id = ascii(at)
    const size = view.getUint32(at + 4, true)
    if (id === 'fmt ' && at + 20 <= view.byteLength) {
      bytesPerSecond = view.getUint32(at + 16, true)
    }
    if (id === 'data') {
      if (!bytesPerSecond) return null
      // A recorder that never went back to fill in the size leaves it too big.
      const dataBytes = Math.min(size, view.byteLength - at - 8)
      return Math.round((dataBytes / bytesPerSecond) * 1000)
    }
    at += 8 + size + (size % 2)
  }
  return null
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}
