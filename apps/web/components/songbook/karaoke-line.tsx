'use client'

import { capoShape } from '@/lib/songbook/chords'
import { LINE_STEPS } from '@/lib/songbook/rhythm'
import { syllableKey, type TimedLine } from '@/lib/songbook/timeline'

import { usePlayback } from './use-playback'

/** Syllables and lines mark their place in the song with this, for seeking. */
export const POSITION_ATTR = 'data-position'

interface KaraokeLineProps {
  timed: TimedLine
  capo: number
  /** Registers a syllable so the ball can find it. */
  syllableRef: (key: string, el: HTMLElement | null) => void
}

/** One line to sing along to: chords over the syllables, lit up as they're
 * sung. The line being sung stands out; the rest stay quiet. */
export function KaraokeLine({ timed, capo, syllableRef }: KaraokeLineProps) {
  const { line, start, rhythm } = timed
  // The 16th being played in this line, or whether it's been sung already.
  const now = usePlayback(({ state, position }) => {
    if (!state.isStarted) return 'ahead'
    const at = Math.floor(position - start)
    if (at < 0) return 'ahead'
    return at < LINE_STEPS ? at : 'sung'
  })
  const isInLoop = usePlayback(({ state }) => {
    const { loop } = state
    return loop !== null && loop.from < start + LINE_STEPS && loop.to > start
  })
  const isActive = typeof now === 'number'
  const step = isActive ? now : now === 'sung' ? LINE_STEPS : -1

  // Each chord sits over the syllable it's written over.
  const chordAt = new Map(line.chords.map((c) => [c.id, c.at]))
  const chordsOver = new Map<number, typeof rhythm.chords>()
  for (const chord of rhythm.chords) {
    const at = chordAt.get(chord.id) ?? 0
    const under =
      rhythm.syllables.findLast((s) => s.start <= at) ?? rhythm.syllables[0]
    const key = under?.start ?? -1
    chordsOver.set(key, [...(chordsOver.get(key) ?? []), chord])
  }
  const currentChord = rhythm.chords.findLast((c) => c.step <= step)

  const chordLabels = (chords: typeof rhythm.chords) => (
    <span className="flex h-6 items-end gap-2 font-mono text-sm font-bold">
      {chords.map((chord) => (
        <span
          key={chord.id}
          className={
            isActive && chord.id === currentChord?.id
              ? 'rounded bg-primary px-1 text-primary-foreground'
              : 'px-1 text-blue-700 dark:text-blue-400'
          }
        >
          {capoShape({ name: chord.name, capo })}
        </span>
      ))}
    </span>
  )

  return (
    <div
      {...{ [POSITION_ATTR]: start }}
      className={`rounded-lg px-3 py-2 transition-colors ${
        line.section ? 'mt-4 first:mt-0' : ''
      } ${isInLoop ? 'bg-amber-400/10' : ''} ${
        isActive ? 'text-2xl' : 'text-xl'
      }`}
    >
      {line.section ? (
        <div className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {line.section}
        </div>
      ) : null}
      {rhythm.syllables.length === 0 ? (
        chordLabels(chordsOver.get(-1) ?? [])
      ) : (
        <div className="flex flex-wrap items-end gap-y-3">
          {rhythm.syllables.map((syllable, index) => {
            const next = rhythm.syllables[index + 1]
            const isSung = syllable.step <= step
            const isCurrent = isActive && isSung && (!next || next.step > step)
            return (
              // The ball lands on top of the whole column, over the chords.
              <span
                key={syllable.start}
                ref={(el) => {
                  syllableRef(
                    syllableKey({ lineId: line.id, start: syllable.start }),
                    el,
                  )
                }}
                className={`flex flex-col ${syllable.continues ? '' : 'mr-[0.35em]'}`}
              >
                {chordLabels(chordsOver.get(syllable.start) ?? [])}
                <span
                  {...{ [POSITION_ATTR]: start + syllable.step }}
                  className={`cursor-pointer leading-tight transition-colors duration-100 ${
                    isCurrent
                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                      : isSung
                        ? isActive
                          ? 'text-amber-600/80 dark:text-amber-400/80'
                          : 'text-muted-foreground'
                        : isActive
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                  }`}
                >
                  {syllable.text}
                  {syllable.continues ? '-' : ''}
                </span>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}
