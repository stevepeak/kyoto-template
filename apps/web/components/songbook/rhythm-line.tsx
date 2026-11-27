'use client'

import { ArrowDown, ArrowUp, Link2, Minus, Plus } from 'lucide-react'
import type { KeyboardEvent } from 'react'

import { capoShape, NO_CHORD } from '@/lib/songbook/chords'
import type { LyricSheet, StrokeDirection } from '@/lib/songbook/lyrics'
import {
  addBar,
  countAt,
  joinSyllable,
  lineRhythm,
  MAX_BARS,
  moveChord,
  moveSyllable,
  nextStroke,
  removeBar,
  setStroke,
  splitSyllable,
  STEPS_PER_BEAT,
  stepsPerBar,
} from '@/lib/songbook/rhythm'
import type { RowSegment } from '@/lib/songbook/timeline'

import { BeatsPlayhead } from './beats-playhead'
import { startStepDrag } from './step-drag'
import { SyllableSplitter } from './syllable-splitter'
import type { ChangeOptions } from './use-undo-history'

/** Each stretch of a line in the Beats view marks its grid with the line's
 * id, for seeking and dragging… */
export const PLAY_LINE_ATTR = 'data-play-line'
/** …and with the 16th of the line it starts on, and how many it shows. */
const FROM_ATTR = 'data-beats-from'
const STEPS_ATTR = 'data-beats-steps'
/** The count along the top of a line, where dragging selects a loop. */
export const RULER_ATTR = 'data-beats-ruler'

/** What's focused in the Rhythm view. */
export type RhythmTarget =
  | { lineId: string; kind: 'syllable'; start: number }
  | { lineId: string; kind: 'chord'; chordId: string }

const COUNTS = ['', 'e', '&', 'a']

/** Gathers items that share a step, so they sit in one cell. */
function byStep<T extends { step: number }>(
  items: T[],
  end: number,
): { step: number; span: number; items: T[] }[] {
  const groups: { step: number; span: number; items: T[] }[] = []
  for (const item of items) {
    const last = groups.at(-1)
    if (last?.step === item.step) last.items.push(item)
    else groups.push({ step: item.step, span: 1, items: [item] })
  }
  for (const [i, group] of groups.entries()) {
    group.span = Math.max(1, (groups[i + 1]?.step ?? end) - group.step)
  }
  return groups
}

/** Places a group in the stretch starting at the 16th `from`. */
function cellStyle(group: { step: number; span: number }, from: number) {
  return {
    gridColumn: `${group.step - from + 1} / span ${group.span}`,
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

const GRID_CLASS = 'grid'
const BAR_BUTTON_CLASS =
  'flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500'

/** The 16th of a line under a point, from the stretches of it on screen;
 * null when the point isn't over that line. */
export function lineStepAt(args: {
  lineId: string
  x: number
  y: number
}): number | null {
  const grid = document
    .elementFromPoint(args.x, args.y)
    ?.closest(`[${CSS.escape(PLAY_LINE_ATTR)}]`)
  if (!grid || grid.getAttribute(PLAY_LINE_ATTR) !== args.lineId) return null
  const from = Number(grid.getAttribute(FROM_ATTR))
  const steps = Number(grid.getAttribute(STEPS_ATTR))
  const rect = grid.getBoundingClientRect()
  const step = Math.floor(((args.x - rect.left) / rect.width) * steps)
  return from + Math.min(steps - 1, Math.max(0, step))
}
const CHIP_CLASS =
  'h-7 cursor-grab touch-none rounded px-1 text-left text-sm whitespace-nowrap select-none outline-none ring-inset hover:ring-1 hover:ring-blue-500/60 focus-visible:ring-2 focus-visible:ring-blue-500 active:cursor-grabbing'

interface RhythmLineProps {
  sheet: LyricSheet
  /** The stretch of the line this shows, within one row. */
  segment: RowSegment
  /** The song's time signature: beats in a bar. */
  beatsPerBar: number
  /** Some stretch in the row starts a section or has a note, so each leaves
   * room for its label. */
  hasLabels: boolean
  /** Off hides the strum row; strums stay in the sheet. */
  isShowingStrums: boolean
  /** The song's last line grows from the placeholder after it instead. */
  isLastLine: boolean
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

/** A stretch of one line laid out in time, within a row of the Beats view:
 * a ruler of 16ths, the chords, the strums, then the syllables. Drag either
 * along the line, onto its other rows too; it snaps to the nearest 16th. */
export function RhythmLine({
  sheet,
  segment,
  beatsPerBar,
  hasLabels,
  isShowingStrums,
  isLastLine,
  onChange,
  capo,
  selected,
  onSelect,
  splittingStart,
  onSplitting,
  chipRef,
  focusLater,
}: RhythmLineProps) {
  const { timed, from } = segment
  const { line, start } = timed
  const { syllables, chords, steps } = lineRhythm({ line, beatsPerBar })
  const countOf = (step: number) => countAt({ step, beatsPerBar })
  const end = from + segment.steps
  const ruler = Array.from({ length: segment.steps }, (_, i) => from + i)
  const inSegment = <T extends { step: number }>(items: T[]) => {
    return items.filter((i) => i.step >= from && i.step < end)
  }
  const gridStyle = {
    gridTemplateColumns: `repeat(${segment.steps}, minmax(0, 1fr))`,
  }
  const isLineEnd = end === steps
  const lineId = line.id
  const stepAt = ({ x, y }: { x: number; y: number }) => {
    return lineStepAt({ lineId, x, y })
  }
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
    const { count, bar } = countOf(step)
    onChange(setStroke({ sheet, lineId, beatsPerBar, step, direction }), {
      label: direction
        ? `Strummed ${direction} on ${count}, bar ${bar}`
        : `Cleared the strum on ${count}, bar ${bar}`,
    })
  }

  const join = (start: number) => {
    const previous = syllables.findLast((s) => s.start < start)
    const syllable = syllables.find((s) => s.start === start)
    onChange(joinSyllable({ sheet, lineId, beatsPerBar, start }), {
      label: `Joined “${previous?.text ?? ''}${syllable?.text ?? ''}”`,
    })
    if (previous) focusLater(keyOf(previous.start))
  }

  return (
    <div className="group/segment relative flex h-full flex-col">
      {hasLabels ? (
        <div className="flex h-5 items-baseline gap-2 text-xs leading-5 text-muted-foreground">
          <span className="truncate font-semibold tracking-wide uppercase">
            {from === 0 ? line.section : null}
          </span>
          {from === 0 && line.note ? (
            <span className="ml-auto truncate italic">{line.note}</span>
          ) : null}
        </div>
      ) : null}
      <div
        {...{
          [PLAY_LINE_ATTR]: line.id,
          [FROM_ATTR]: from,
          [STEPS_ATTR]: segment.steps,
        }}
        className="relative font-mono"
      >
        <BeatsPlayhead start={start + from} steps={segment.steps} />
        <div
          {...{ [RULER_ATTR]: '' }}
          style={gridStyle}
          className={`${GRID_CLASS} cursor-ew-resize touch-none select-none`}
          aria-hidden="true"
        >
          {ruler.map((step) => {
            const beat = Math.floor(step / STEPS_PER_BEAT)
            const isBeat = step % STEPS_PER_BEAT === 0
            const isHere = step === selectedStep
            const isShaded = beat % 2 === 0
            return (
              <span
                key={step}
                className={`h-5 text-center text-[11px] leading-5 ${
                  step % stepsPerBar(beatsPerBar) === 0
                    ? 'border-l-2 border-border'
                    : ''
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
                {isBeat
                  ? (beat % beatsPerBar) + 1
                  : COUNTS[step % STEPS_PER_BEAT]}
              </span>
            )
          })}
        </div>

        <div style={gridStyle} className={GRID_CLASS}>
          {byStep(inSegment(chords), end).map((group) => (
            <div
              key={group.step}
              style={cellStyle(group, from)}
              className="flex"
            >
              {group.items.map((chord) => {
                const { count, bar } = countOf(chord.step)
                const name = capoShape({ name: chord.name, capo })
                return (
                  <button
                    key={chord.id}
                    ref={(chip) => chipRef(chordKeyOf(chord.id), chip)}
                    type="button"
                    aria-label={`Chord ${name}, on ${count}, bar ${bar}`}
                    onFocus={() => {
                      onSelect({
                        lineId,
                        kind: 'chord',
                        chordId: chord.id,
                      })
                    }}
                    onPointerDown={(event) => {
                      startStepDrag({
                        event,
                        stepAt,
                        onMove: ({ delta, dragId }) => {
                          onChange(
                            moveChord({
                              sheet,
                              lineId,
                              beatsPerBar,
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
                          beatsPerBar,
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
                    className={`${CHIP_CLASS} font-bold ${
                      chord.name === NO_CHORD
                        ? 'text-muted-foreground'
                        : 'text-chord'
                    }`}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        {isShowingStrums ? (
          <div style={gridStyle} className={GRID_CLASS}>
            {ruler.map((step) => {
              const direction = strokeAt.get(step) ?? null
              const { count, bar } = countOf(step)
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
        ) : null}

        <div style={gridStyle} className={GRID_CLASS}>
          {byStep(inSegment(syllables), end).map((group) => (
            <div
              key={group.step}
              style={cellStyle(group, from)}
              className="flex gap-1"
            >
              {group.items.map((syllable) => {
                const { count, bar } = countOf(syllable.step)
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
                            beatsPerBar,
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
                      ref={(chip) => {
                        return chipRef(keyOf(syllable.start), chip)
                      }}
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
                          stepAt,
                          onMove: ({ delta, ripple, dragId }) => {
                            onChange(
                              moveSyllable({
                                sheet,
                                lineId,
                                beatsPerBar,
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
                              beatsPerBar,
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
      {isLineEnd && !isLastLine ? (
        // Grows or shrinks the line by a bar; the song after it moves along.
        <div className="flex items-center gap-2 pt-1 opacity-0 transition-opacity group-hover/segment:opacity-100 focus-within:opacity-100">
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
          {line.bars > 1 ? (
            <button
              type="button"
              aria-label={`Remove bar ${line.bars} of this line`}
              title="Remove the line's last bar"
              onClick={() => {
                onChange(removeBar({ sheet, lineId, beatsPerBar }), {
                  label: `Removed bar ${line.bars}`,
                })
              }}
              className={BAR_BUTTON_CLASS}
            >
              <Minus className="size-3" aria-hidden="true" />
              Remove bar
            </button>
          ) : null}
          {line.bars < MAX_BARS ? (
            <button
              type="button"
              aria-label="Add a bar after this line"
              title="Add a bar after this line"
              onClick={() => {
                onChange(addBar({ sheet, lineId, beatsPerBar }), {
                  label: `Added bar ${line.bars + 1}`,
                })
              }}
              className={BAR_BUTTON_CLASS}
            >
              <Plus className="size-3" aria-hidden="true" />
              Add bar
            </button>
          ) : null}
          <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
      ) : null}
    </div>
  )
}
