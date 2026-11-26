// Tone.js plumbing shared by the samples page: unlocking audio, decoding
// recordings and playing saved samples back.

import * as Tone from 'tone'

import { toMono } from '@/lib/songbook/sample-audio'

/** A mono recording at the audio context's sample rate. */
export type Recording = { samples: Float32Array; sampleRate: number }

/** Where a saved sample's WAV is served (see `app/api/samples`). */
export function sampleUrl(r2Key: string): string {
  return `/api/samples/${r2Key}`
}

/** Browsers only start audio from a click or tap; call this from one. */
export async function startAudio(): Promise<void> {
  if (Tone.getContext().state !== 'running') await Tone.start()
}

/** Decodes any audio the browser can (WebM, MP3, WAV…) to mono. Decoding
 * resamples to the context's rate, so it plays back at the right pitch. */
export async function decodeToMono(data: ArrayBuffer): Promise<Recording> {
  const buffer = await Tone.getContext().decodeAudioData(data)
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => {
    return buffer.getChannelData(i)
  })
  return { samples: toMono(channels), sampleRate: buffer.sampleRate }
}

/** Plays raw samples once; returns a function that stops them early.
 * `onEnd` runs either way. */
export function playRecording(args: {
  samples: Float32Array
  onEnd: () => void
}): () => void {
  const player = new Tone.Player(Tone.ToneAudioBuffer.fromArray(args.samples))
  player.toDestination()
  player.onstop = () => {
    player.dispose()
    args.onEnd()
  }
  player.start()
  return () => {
    if (player.state === 'started') player.stop()
  }
}

const buffers = new Map<string, Promise<Tone.ToneAudioBuffer>>()

/** Plays a saved sample once, loading it the first time. */
export async function playSample(url: string): Promise<void> {
  await startAudio()
  let buffer = buffers.get(url)
  if (!buffer) {
    buffer = Tone.ToneAudioBuffer.fromUrl(url)
    buffers.set(url, buffer)
    // A failed load shouldn't stick; let the next tap retry.
    buffer.catch(() => buffers.delete(url))
  }
  const player = new Tone.Player(await buffer).toDestination()
  player.onstop = () => player.dispose()
  player.start()
}
