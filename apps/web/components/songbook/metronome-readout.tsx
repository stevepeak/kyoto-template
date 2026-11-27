'use client'

import { STEPS_PER_BEAT } from '@/lib/songbook/rhythm'
import { barAt } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

/** A light for each beat of the bar, the one being played lit, and where
 * the song is, e.g. `Bar 3 · 2`. */
export function MetronomeReadout() {
  const beatsPerBar = usePlayback(({ state }) => state.beatsPerBar)
  const beat = usePlayback(({ state, position }) => {
    if (!state.isStarted) return null
    return Math.floor(position / STEPS_PER_BEAT) % state.beatsPerBar
  })
  const bar = usePlayback(({ state, position }) => {
    if (!state.isStarted) return null
    return barAt({ position, beatsPerBar: state.beatsPerBar })
  })
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1" aria-hidden="true">
        {Array.from({ length: beatsPerBar }, (_, b) => (
          <span
            key={b}
            className={`size-2 rounded-full transition-colors duration-75 ${
              beat === b
                ? b === 0
                  ? 'bg-primary'
                  : 'bg-foreground'
                : 'bg-muted-foreground/25'
            }`}
          />
        ))}
      </div>
      {bar !== null && beat !== null ? (
        <span className="w-20 font-mono text-xs text-muted-foreground tabular-nums">
          Bar {bar} · {beat + 1}
        </span>
      ) : null}
    </div>
  )
}
