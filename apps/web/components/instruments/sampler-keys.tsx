'use client'

import { useEffect, useRef, useState } from 'react'
import * as Tone from 'tone'
import { z } from 'zod'

import { isSharp, pitchRange } from '@/lib/songbook/pitches'

import { startAudio } from './tone-audio'

interface SamplerKeysProps {
  /** Pitched samples, by pitch, e.g. `{ C4: '/api/samples/…' }`. */
  urls: Record<string, string>
}

const urlsSchema = z.record(z.string(), z.string())

/** The octaves the keyboard shows: those with samples, at least two. */
function octaves(pitches: string[]): { from: number; to: number } {
  const numbers = pitches.map((pitch) => Number(pitch.slice(-1)))
  const from = Math.min(...numbers)
  return { from, to: Math.max(from + 1, ...numbers) }
}

/**
 * A keyboard that plays an instrument's pitched samples through
 * `Tone.Sampler`, which repitches the nearest sample for keys without one.
 */
export function SamplerKeys({ urls }: SamplerKeysProps) {
  const samplerRef = useRef<Tone.Sampler | null>(null)
  // Rebuild the sampler only when the samples change, not every render.
  const urlsKey = JSON.stringify(urls)
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const isLoaded = loadedKey === urlsKey

  useEffect(() => {
    const instance = new Tone.Sampler({
      urls: urlsSchema.parse(JSON.parse(urlsKey)),
      onload: () => setLoadedKey(urlsKey),
    }).toDestination()
    samplerRef.current = instance
    return () => {
      samplerRef.current = null
      instance.dispose()
    }
  }, [urlsKey])

  const sampled = Object.keys(urls)
  const keys = pitchRange(octaves(sampled))

  const press = async (pitch: string) => {
    await startAudio()
    if (isLoaded) samplerRef.current?.triggerAttack(pitch)
  }
  const release = (pitch: string) => {
    if (isLoaded) samplerRef.current?.triggerRelease(pitch)
  }

  return (
    <div className="overflow-x-auto">
      <div
        className="flex h-24 min-w-max gap-px select-none"
        aria-busy={!isLoaded}
      >
        {keys.map((pitch) => {
          const isBlack = isSharp(pitch)
          return (
            <button
              key={pitch}
              type="button"
              aria-label={`Play ${pitch}`}
              onPointerDown={() => void press(pitch)}
              onPointerUp={() => release(pitch)}
              onPointerLeave={() => release(pitch)}
              className={`flex w-7 touch-none flex-col items-center justify-end rounded-b pb-1 text-[10px] font-mono active:opacity-70 ${
                isBlack
                  ? 'h-16 bg-foreground text-background'
                  : 'h-full border border-border bg-background text-muted-foreground'
              }`}
            >
              {sampled.includes(pitch) ? (
                <span className="mb-0.5 h-1.5 w-1.5 rounded-full bg-primary" />
              ) : null}
              {pitch.startsWith('C') && !isBlack ? pitch : ''}
            </button>
          )
        })}
      </div>
    </div>
  )
}
