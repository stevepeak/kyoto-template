'use client'

import { STEPS_PER_BAR } from '@/lib/songbook/rhythm'

import { usePlayback } from './use-playback'

interface BeatsPlayheadProps {
  /** Where the line starts in the song. */
  start: number
  /** How many 16ths the line lasts. */
  steps: number
}

/** How long a loop is, e.g. `3 beats` or `2 bars`. */
function loopLength(steps: number): string {
  if (steps % STEPS_PER_BAR === 0) {
    const bars = steps / STEPS_PER_BAR
    return `${bars} ${bars === 1 ? 'bar' : 'bars'}`
  }
  const beats = steps / 4
  return `${beats} ${beats === 1 ? 'beat' : 'beats'}`
}

/** Over one line of the Beats view: the loop shaded, a loop being dragged
 * out outlined, and while playing, a line sweeping through the 16ths with the
 * one being played lit. */
export function BeatsPlayhead({ start, steps }: BeatsPlayheadProps) {
  const percent = (step: number) => `${(step / steps) * 100}%`
  const step = usePlayback(({ state, position }) => {
    if (!state.isStarted) return null
    const at = position - start
    return at >= 0 && at < steps ? at : null
  })
  const loop = usePlayback(({ state }) => state.loop)
  const loopFrom = loop ? Math.max(0, loop.from - start) : 0
  const loopTo = loop ? Math.min(steps, loop.to - start) : 0
  const selecting = usePlayback(({ state }) => state.selecting)
  const selectFrom = selecting ? Math.max(0, selecting.from - start) : 0
  const selectTo = selecting ? Math.min(steps, selecting.to - start) : 0
  // The length is labelled once, on the line the selection starts in.
  const isSelectStart =
    selecting !== null &&
    selecting.from >= start &&
    selecting.from < start + steps

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {loopTo > loopFrom && !selecting ? (
        <div
          style={{ left: percent(loopFrom), width: percent(loopTo - loopFrom) }}
          className="absolute inset-y-0 bg-amber-400/15 dark:bg-amber-400/10"
        />
      ) : null}
      {selecting && selectTo > selectFrom ? (
        <div
          style={{
            left: percent(selectFrom),
            width: percent(selectTo - selectFrom),
          }}
          className={`absolute inset-y-0 z-10 border-y-2 border-amber-500 bg-amber-400/25 dark:bg-amber-400/20 ${
            selecting.from >= start ? 'rounded-l border-l-2' : ''
          } ${selecting.to <= start + steps ? 'rounded-r border-r-2' : ''}`}
        >
          {isSelectStart ? (
            <span className="absolute bottom-0.5 left-0.5 rounded bg-amber-500 px-1.5 text-[11px] leading-5 font-semibold whitespace-nowrap text-white">
              Loop {loopLength(selecting.to - selecting.from)}
            </span>
          ) : null}
        </div>
      ) : null}
      {step === null ? null : (
        <>
          <div
            style={{
              left: percent(Math.floor(step)),
              width: percent(1),
            }}
            className="absolute top-0 h-5 bg-primary/25"
          />
          <div
            style={{ left: percent(step) }}
            className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-primary"
          />
        </>
      )}
    </div>
  )
}
