'use client'

import { barAt } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

/** Four lights for the beats of the bar, the one being played lit, and where
 * the song is, e.g. `Bar 3 · 2`. */
export function MetronomeReadout() {
  const beat = usePlayback(({ state, position }) => {
    return state.isStarted ? Math.floor(position / 4) % 4 : null
  })
  const bar = usePlayback(({ state, position }) => {
    return state.isStarted ? barAt(position) : null
  })
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((b) => (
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
