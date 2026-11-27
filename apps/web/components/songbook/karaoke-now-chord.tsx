'use client'

import { capoShape, NO_CHORD } from '@/lib/songbook/chords'
import type { Timeline } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

interface KaraokeNowChordProps {
  timeline: Timeline
  capo: number
}

/** The chord to play now, big, and the one coming up. */
export function KaraokeNowChord({ timeline, capo }: KaraokeNowChordProps) {
  const step = usePlayback(({ state, position }) => {
    return state.isStarted ? Math.floor(position) : null
  })
  const chords = timeline.lines.flatMap(({ start, rhythm }) => {
    return rhythm.chords.map((c) => ({ ...c, position: start + c.step }))
  })
  if (chords.length === 0) return null
  // Before starting, the first chord is the one to get ready on.
  const nextIndex =
    step === null ? 1 : chords.findIndex((c) => c.position > step)
  const now = nextIndex === -1 ? chords.at(-1) : chords[nextIndex - 1]
  const next = nextIndex === -1 ? null : chords[nextIndex]
  const name = (chord: { name: string } | null | undefined) => {
    return chord ? capoShape({ name: chord.name, capo }) : '—'
  }

  return (
    <div className="flex items-baseline gap-3 font-mono">
      <span
        className={`text-3xl font-bold ${
          now?.name === NO_CHORD ? 'text-muted-foreground' : 'text-chord'
        }`}
      >
        {name(now)}
      </span>
      {next ? (
        <span className="text-sm text-muted-foreground">
          then <span className="font-bold">{name(next)}</span>
        </span>
      ) : null}
    </div>
  )
}
