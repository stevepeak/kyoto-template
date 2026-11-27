'use client'

import type { TimedLine } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

interface ChordsPlayMarkerProps {
  timed: TimedLine
  /** The column a lyric character is shown at. */
  toColumn: (at: number) => number
}

/** Over one line of the Chords view: a tint while it's playing or in the
 * loop, and a highlighter over the syllable being sung. It never takes the
 * pointer, so the line stays editable underneath. */
export function ChordsPlayMarker({ timed, toColumn }: ChordsPlayMarkerProps) {
  const { start, rhythm } = timed
  const lineSteps = rhythm.steps
  const step = usePlayback(({ state, position }) => {
    if (!state.isStarted) return null
    const at = Math.floor(position - start)
    return at >= 0 && at < lineSteps ? at : null
  })
  const isInLoop = usePlayback(({ state }) => {
    const { loop } = state
    return loop !== null && loop.from < start + lineSteps && loop.to > start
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
            left: `${toColumn(syllable.start)}ch`,
            width: `${toColumn(syllable.start + syllable.text.length) - toColumn(syllable.start)}ch`,
          }}
          className="absolute top-6 bottom-0 rounded-sm bg-primary/20 transition-[left,width] duration-75"
        />
      ) : null}
    </div>
  )
}
