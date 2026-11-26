'use client'

import { ArrowDown, ArrowUp, Link2 } from 'lucide-react'
import { type KeyboardEvent, useRef } from 'react'

import { capoShape } from '@/lib/songbook/chords'
import type {
  LyricLine,
  LyricSheet,
  StrokeDirection,
} from '@/lib/songbook/lyrics'
import {
  countAt,
  joinSyllable,
  LINE_STEPS,
  lineRhythm,
  moveChord,
  moveSyllable,
  nextStroke,
  setStroke,
  splitSyllable,
  STEPS_PER_BAR,
} from '@/lib/songbook/rhythm'

import { BeatsPlayhead } from './beats-playhead'
import { startStepDrag } from './step-drag'
import { SyllableSplitter } from './syllable-splitter'
import type { ChangeOptions } from './use-undo-history'

/** Lines of the Beats view mark their grid with this, for seeking. */
export const PLAY_LINE_ATTR = 'data-play-line'
/** The count along the top of a line, where dragging selects a loop. */
export const RULER_ATTR = 'data-beats-ruler'

/** What's focused in the Rhythm view. */
export type RhythmTarget =
  | { lineId: string; kind: 'syllable'; start: number }
  | { lineId: string; kind: 'chord'; chordId: string }

const COUNTS = ['', 'e', '&', 'a']
const RULER = Array.from({ length: LINE_STEPS }, (_, step) => step)

/** Gathers items that share a step, so they sit in one cell. */
function byStep<T extends { step: number }>(
  items: T[],
): { step: number; span: number; items: T[] }[] {
  const groups: { step: number; span: number; items: T[] }[] = []
  for (const item of items) {
    const last = groups.at(-1)
    if (last?.step === item.step) last.items.push(item)
    else groups.push({ step: item.step, span: 1, items: [item] })
  }
  for (const [i, group] of groups.entries()) {
    group.span = Math.max(1, (groups[i + 1]?.step ?? LINE_STEPS) - group.step)
  }
  return groups
}

function cellStyle(group: { step: number; span: number }) {
  return {
    gridColumn: `${group.step + 1} / span ${group.span}`,
    gridRow: 1,
  }
}

/** The stroke a key sets on a focused step: ↓/D down, ↑/U up, Backspace
 * clears. `undefined` for other keys. */
function strokeKey(event: KeyboardEvent): StrokeDirection | null | undefined {
  if (event.key === 'ArrowDown' || event.key === 'd') return 'down'
  if (event.key === 'ArrowUp' || event.key === 'u') return 'up'
  if (event.key === 'Backspace' || event.key === 'Delete') return null
  return undefined
}

/** How far ←/→ moves a chip, in 16ths. */
function nudge(event: KeyboardEvent): number | null {
  if (event.key === 'ArrowLeft') return -1
  if (event.key === 'ArrowRight') return 1
  return null
}

const GRID_CLASS = 'grid grid-cols-[repeat(32,minmax(0,1fr))]'
const CHIP_CLASS =
  'h-7 cursor-grab touch-none rounded px-1 text-left text-sm whitespace-nowrap select-none outline-none ring-inset hover:ring-1 hover:ring-blue-500/60 focus-visible:ring-2 focus-visible:ring-blue-500 active:cursor-grabbing'

interface RhythmLineProps {
  sheet: LyricSheet
  line: LyricLine
  /** Where the line starts in the song, or null if it takes no time. */
  start: number | null
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  capo: number
  selected: RhythmTarget | null
  onSelect: (target: RhythmTarget) => void
  /** The syllable opened up for splitting, by its first letter. */
  splittingStart: number | null
  onSplitting: (start: number | null) => void
  /** Registers a chip so focus can move to it after a split or join. */
  chipRef: (key: string, chip: HTMLElement | null) => void
  /** Focus moves to this chip once the next render lands. */
  focusLater: (key: string) => void
}

/** One line laid out in time: a ruler of 16ths, the chords, then the
 * syllables. Drag either along the line; it snaps to the nearest 16th. */
export function RhythmLine({
  sheet,
  line,
  start,
  onChange,
  capo,
  selected,
  onSelect,
  splittingStart,
  onSplitting,
  chipRef,
  focusLater,
}: RhythmLineProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const { syllables, chords } = lineRhythm(line)
  const lineId = line.id
  const strokeAt = new Map(line.strokes.map((s) => [s.step, s.direction]))
  const keyOf = (start: number) => `${lineId}:${start}`
  const chordKeyOf = (chordId: string) => `${lineId}:chord:${chordId}`

  const selectedStep = (() => {
    if (selected?.lineId !== lineId) return null
    if (selected.kind === 'syllable') {
      return syllables.find((s) => s.start === selected.start)?.step ?? null
    }
    return chords.find((c) => c.id === selected.chordId)?.step ?? null
  })()

  const strum = (step: number, direction: StrokeDirection | null) => {
    const { count, bar } = countAt(step)
    onChange(setStroke({ sheet, lineId, step, direction }), {
      label: direction
        ? `Strummed ${direction} on ${count}, bar ${bar}`
        : `Cleared the strum on ${count}, bar ${bar}`,
    })
  }

  const join = (start: number) => {
    const previous = syllables.findLast((s) => s.start < start)
    const syllable = syllables.find((s) => s.start === start)
    onChange(joinSyllable({ sheet, lineId, start }), {
      label: `Joined “${previous?.text ?? ''}${syllable?.text ?? ''}”`,
    })
    if (previous) focusLater(keyOf(previous.start))
  }

  if (syllables.length === 0 && chords.length === 0) {
    // A blank line between verses keeps its gap.
    return <div className="h-4" />
  }

  return (
    <div className={line.section ? 'mt-4 first:mt-0' : ''}>
      {line.section && (
        <div className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {line.section}
        </div>
      )}
      <div className="overflow-x-auto rounded-md border border-border bg-card px-1 pb-1 shadow-xs">
        <div
          ref={gridRef}
          {...{ [PLAY_LINE_ATTR]: line.id }}
          className="relative min-w-[44rem] font-mono"
        >
          {start === null ? null : <BeatsPlayhead start={start} />}
          <div
            {...{ [RULER_ATTR]: '' }}
            className={`${GRID_CLASS} cursor-ew-resize touch-none select-none`}
            aria-hidden="true"
          >
            {RULER.map((step) => {
              const isBeat = step % 4 === 0
              const isHere = step === selectedStep
              const isShaded = Math.floor(step / 4) % 2 === 0
              return (
                <span
                  key={step}
                  className={`h-5 text-center text-[11px] leading-5 ${
                    step % STEPS_PER_BAR === 0 ? 'border-l-2 border-border' : ''
                  } ${
                    isHere
                      ? 'bg-blue-600 font-semibold text-white'
                      : `${isShaded ? 'bg-muted/70' : ''} ${
                          isBeat
                            ? 'font-semibold text-foreground'
                            : 'text-muted-foreground'
                        }`
                  }`}
                >
                  {isBeat ? (Math.floor(step / 4) % 4) + 1 : COUNTS[step % 4]}
                </span>
              )
            })}
          </div>

          <div className={GRID_CLASS}>
            {byStep(chords).map((group) => (
              <div key={group.step} style={cellStyle(group)} className="flex">
                {group.items.map((chord) => {
                  const { count, bar } = countAt(chord.step)
                  const name = capoShape({ name: chord.name, capo })
                  return (
                    <button
                      key={chord.id}
                      ref={(chip) => chipRef(chordKeyOf(chord.id), chip)}
                      type="button"
                      aria-label={`Chord ${name}, on ${count}, bar ${bar}`}
                      onFocus={() => {
                        onSelect({ lineId, kind: 'chord', chordId: chord.id })
                      }}
                      onPointerDown={(event) => {
                        startStepDrag({
                          event,
                          grid: gridRef.current,
                          onMove: ({ delta, dragId }) => {
                            onChange(
                              moveChord({
                                sheet,
                                lineId,
                                chordId: chord.id,
                                step: chord.step + delta,
                              }),
                              {
                                label: `Moved chord ${name}`,
                                group: `drag:${dragId}`,
                                merge: true,
                              },
                            )
                            // The move can land the chip in a new element;
                            // keep focus on it.
                            focusLater(chordKeyOf(chord.id))
                          },
                        })
                      }}
                      onKeyDown={(event) => {
                        const delta = nudge(event)
                        if (delta === null) return
                        event.preventDefault()
                        onChange(
                          moveChord({
                            sheet,
                            lineId,
                            chordId: chord.id,
                            step: chord.step + delta,
                          }),
                          // Nudges in a row undo as one move.
                          {
                            label: `Moved chord ${name}`,
                            group: `nudge:${chord.id}`,
                          },
                        )
                        focusLater(chordKeyOf(chord.id))
                      }}
                      className={`${CHIP_CLASS} font-bold text-blue-700 dark:text-blue-400`}
                    >
                      {name}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          <div className={GRID_CLASS}>
            {RULER.map((step) => {
              const direction = strokeAt.get(step) ?? null
              const { count, bar } = countAt(step)
              const Arrow = direction === 'up' ? ArrowUp : ArrowDown
              return (
                <button
                  key={step}
                  type="button"
                  // Only strums are tab stops; empty steps are a click away.
                  tabIndex={direction ? 0 : -1}
                  aria-label={`${direction ? `Strum ${direction}` : 'No strum'} on ${count}, bar ${bar}`}
                  onClick={() => strum(step, nextStroke(direction))}
                  onKeyDown={(event) => {
                    const next = strokeKey(event)
                    if (next === undefined) return
                    event.preventDefault()
                    if (next !== direction) strum(step, next)
                  }}
                  className={`group/stroke flex h-6 items-center justify-center outline-none ring-inset hover:bg-muted focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    direction === 'up'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-foreground'
                  }`}
                >
                  <Arrow
                    aria-hidden="true"
                    className={`size-3.5 ${
                      direction ? '' : 'opacity-0 group-hover/stroke:opacity-30'
                    }`}
                  />
                </button>
              )
            })}
          </div>

          <div className={GRID_CLASS}>
            {byStep(syllables).map((group) => (
              <div
                key={group.step}
                style={cellStyle(group)}
                className={`flex gap-1 ${
                  group.step % 4 === 0
                    ? ''
                    : 'bg-amber-50/70 dark:bg-amber-950/20'
                }`}
              >
                {group.items.map((syllable) => {
                  const { count, bar } = countAt(syllable.step)
                  const label = `${syllable.text}${syllable.continues ? '-' : ''}`
                  if (splittingStart === syllable.start) {
                    return (
                      <SyllableSplitter
                        key={syllable.start}
                        text={syllable.text}
                        onSplit={(index) => {
                          onChange(
                            splitSyllable({
                              sheet,
                              lineId,
                              at: syllable.start + index,
                            }),
                            { label: `Split “${syllable.text}”` },
                          )
                          onSplitting(null)
                          focusLater(keyOf(syllable.start))
                        }}
                        onDone={() => {
                          onSplitting(null)
                          focusLater(keyOf(syllable.start))
                        }}
                      />
                    )
                  }
                  return (
                    <span
                      key={syllable.start}
                      className="group/syllable relative flex"
                    >
                      {syllable.isWordStart ? null : (
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label={`Join “${syllable.text}” to the syllable before`}
                          onClick={() => join(syllable.start)}
                          className="absolute top-1/2 -left-2.5 z-10 flex size-4 -translate-y-1/2 items-center justify-center rounded-full bg-background text-muted-foreground opacity-0 shadow-sm ring-1 ring-border transition-opacity group-hover/syllable:opacity-100 hover:text-foreground"
                        >
                          <Link2 className="size-3" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        ref={(chip) => chipRef(keyOf(syllable.start), chip)}
                        type="button"
                        aria-label={`${label}, on ${count}, bar ${bar}`}
                        onFocus={() => {
                          onSelect({
                            lineId,
                            kind: 'syllable',
                            start: syllable.start,
                          })
                        }}
                        onDoubleClick={() => {
                          if (syllable.text.length > 1) {
                            onSplitting(syllable.start)
                          }
                        }}
                        onPointerDown={(event) => {
                          startStepDrag({
                            event,
                            grid: gridRef.current,
                            onMove: ({ delta, ripple, dragId }) => {
                              onChange(
                                moveSyllable({
                                  sheet,
                                  lineId,
                                  start: syllable.start,
                                  step: syllable.step + delta,
                                  ripple,
                                }),
                                {
                                  label: `Moved “${syllable.text}”`,
                                  group: `drag:${dragId}`,
                                  merge: true,
                                },
                              )
                              focusLater(keyOf(syllable.start))
                            },
                          })
                        }}
                        onKeyDown={(event) => {
                          const delta = nudge(event)
                          if (delta !== null) {
                            event.preventDefault()
                            onChange(
                              moveSyllable({
                                sheet,
                                lineId,
                                start: syllable.start,
                                step: syllable.step + delta,
                                ripple: event.shiftKey,
                              }),
                              {
                                label: `Moved “${syllable.text}”`,
                                group: `nudge:${lineId}:${syllable.start}`,
                              },
                            )
                            focusLater(keyOf(syllable.start))
                          } else if (
                            event.key === 'Enter' &&
                            syllable.text.length > 1
                          ) {
                            event.preventDefault()
                            onSplitting(syllable.start)
                          } else if (
                            event.key === 'Backspace' &&
                            !syllable.isWordStart
                          ) {
                            event.preventDefault()
                            join(syllable.start)
                          }
                        }}
                        className={`${CHIP_CLASS} text-foreground`}
                      >
                        {label}
                      </button>
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
