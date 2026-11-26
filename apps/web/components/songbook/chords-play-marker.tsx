'use client'

import { LINE_STEPS } from '@/lib/songbook/rhythm'
import type { TimedLine } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

interface ChordsPlayMarkerProps {
  timed: TimedLine
}

/** Over one line of the Chords view: a tint while it's playing or in the
 * loop, and a highlighter over the syllable being sung. It never takes the
 * pointer, so the line stays editable underneath. */
export function ChordsPlayMarker({ timed }: ChordsPlayMarkerProps) {
  const { start, rhythm } = timed
  const step = usePlayback(({ state, position }) => {
    if (!state.isStarted) return null
    const at = Math.floor(position - start)
    return at >= 0 && at < LINE_STEPS ? at : null
  })
  const isInLoop = usePlayback(({ state }) => {
    const { loop } = state
    return loop !== null && loop.from < start + LINE_STEPS && loop.to > start
  })
  if (step === null && !isInLoop) return null

  const syllable =
    step === null ? null : rhythm.syllables.findLast((s) => s.step <= step)

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div
        className={`absolute inset-0 rounded ${
          step === null
            ? 'bg-amber-400/10'
            : isInLoop
              ? 'bg-amber-400/15'
              : 'bg-primary/5'
        }`}
      />
      {syllable ? (
        <div
          style={{
            left: `${syllable.start}ch`,
            width: `${syllable.text.length}ch`,
          }}
          className="absolute top-6 bottom-0 rounded-sm bg-primary/20 transition-[left,width] duration-75"
        />
      ) : null}
    </div>
  )
}
