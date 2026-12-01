'use client'

import { ArrowDown, ArrowUp, Link2, Plus, X } from 'lucide-react'
import { type KeyboardEvent, useState } from 'react'

import { capoShape, NO_CHORD } from '@/lib/songbook/chords'
import type { LyricSheet, StrokeDirection } from '@/lib/songbook/lyrics'
import {
  addBar,
  isBarEmpty,
  countAt,
  joinSyllable,
  type LineRhythm,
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
import type { RowSegment, TimedLine } from '@/lib/songbook/timeline'

import { BeatsPlayhead } from './beats-playhead'
import { startStepDrag } from './step-drag'
import { SyllableSplitter } from './syllable-splitter'
import type { ChangeOptions } from './use-undo-history'

/** Each stretch of a line in the Beats view marks its grid, for seeking and
 * dragging… */
export const PLAY_LINE_ATTR = 'data-play-line'
/** …with where in the song it starts, and how many 16ths it shows. */
const POSITION_ATTR = 'data-beats-position'
const STEPS_ATTR = 'data-beats-steps'
/** The count along the top of a line, where dragging selects a loop. */
export const RULER_ATTR = 'data-beats-ruler'

/** What's focused in the Rhythm view. */
export type RhythmTarget =
  | { lineId: string; kind: 'syllable'; start: number }
  | { lineId: string; kind: 'chord'; chordId: string }

const COUNTS = ['', 'e', '&', 'a']

/** A syllable or chord in a stretch: the line it belongs to, and the 16th it
 * sits on in this stretch's line. A pickup belongs to the next line. */
type Placed<T> = { owner: TimedLine; item: T; step: number }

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
  'absolute top-0 z-20 flex h-5 items-center justify-center gap-1 rounded bg-background text-xs text-muted-foreground shadow-sm ring-1 ring-border outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-blue-500'

/** The 16th of the song under a point; null when it isn't over a line. */
export function songPositionAt(args: { x: number; y: number }): number | null {
  const grid = document
    .elementFromPoint(args.x, args.y)
    ?.closest(`[${CSS.escape(PLAY_LINE_ATTR)}]`)
  if (!grid) return null
  return positionIn({ grid, x: args.x, canPassEnd: false })
}

/** The 16th of the song nearest a point, for dragging: between rows it
 * takes the closest one, and past the song's end it carries on, so the last
 * line can grow. */
export function nearestSongPosition(args: {
  x: number
  y: number
}): number | null {
  let nearest: { grid: Element; distance: number } | null = null
  let end: Element | null = null
  for (const grid of document.querySelectorAll(
    `[${CSS.escape(PLAY_LINE_ATTR)}]`,
  )) {
    const rect = grid.getBoundingClientRect()
    const distance = Math.hypot(
      Math.max(0, rect.left - args.x, args.x - rect.right),
      Math.max(0, rect.top - args.y, args.y - rect.bottom),
    )
    if (!nearest || distance < nearest.distance) nearest = { grid, distance }
    if (!end || endOf(grid) > endOf(end)) end = grid
  }
  if (!nearest) return null
  return positionIn({
    grid: nearest.grid,
    x: args.x,
    canPassEnd: nearest.grid === end,
  })
}

function endOf(grid: Element): number {
  return (
    Number(grid.getAttribute(POSITION_ATTR)) +
    Number(grid.getAttribute(STEPS_ATTR))
  )
}

function positionIn(args: {
  grid: Element
  x: number
  canPassEnd: boolean
}): number {
  const position = Number(args.grid.getAttribute(POSITION_ATTR))
  const steps = Number(args.grid.getAttribute(STEPS_ATTR))
  const rect = args.grid.getBoundingClientRect()
  const step = Math.floor(((args.x - rect.left) / rect.width) * steps)
  const last = args.canPassEnd ? Infinity : steps - 1
  return position + Math.min(last, Math.max(0, step))
}
// A chip never runs past the next one's 16th — it's cut short with "…"
// instead — so what's drawn is in the order it's played. Raised over the
// rows' other layers so nothing takes its clicks.
const CHIP_CLASS =
  'relative z-10 h-7 min-w-0 truncate cursor-grab touch-none rounded px-1 text-left text-sm select-none outline-none ring-inset hover:ring-1 hover:ring-blue-500/60 focus-visible:ring-2 focus-visible:ring-blue-500 active:cursor-grabbing'

interface RhythmLineProps {
  sheet: LyricSheet
  /** The stretch of the line this shows, within one row. */
  segment: RowSegment
  /** The line played after this one; its pickup shows in this one's end. */
  next: TimedLine | null
  /** The song's time signature: beats in a bar. */
  beatsPerBar: number
  /** Off hides the strum row; strums stay in the sheet. */
  isShowingStrums: boolean
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  capo: number
  selected: RhythmTarget | null
  onSelect: (target: RhythmTarget) => void
  /** The syllable opened up for splitting, by its line and first letter. */
  splitting: { lineId: string; start: number } | null
  onSplitting: (target: { lineId: string; start: number } | null) => void
  /** Registers a chip so focus can move to it after a split or join. */
  chipRef: (key: string, chip: HTMLElement | null) => void
  /** Focus moves to this chip once the next render lands. */
  focusLater: (key: string) => void
  /** A chip is being dragged somewhere in the view: bar controls hide. */
  isDragging: boolean
  onDraggingChange: (isDragging: boolean) => void
}

/** A stretch of one line laid out in time, within a row of the Beats view:
 * a ruler of 16ths, the chords, the strums, then the syllables. Drag either
 * along the line, onto its other rows too, or back into the line before as a
 * pickup; it snaps to the nearest 16th and pushes what it reaches. */
export function RhythmLine({
  sheet,
  segment,
  next,
  beatsPerBar,
  isShowingStrums,
  onChange,
  capo,
  selected,
  onSelect,
  splitting,
  onSplitting,
  chipRef,
  focusLater,
  isDragging,
  onDraggingChange,
}: RhythmLineProps) {
  const { timed, from } = segment
  const { line, start } = timed
  const { steps } = timed.rhythm
  const countOf = (step: number) => countAt({ step, beatsPerBar })
  const end = from + segment.steps
  const ruler = Array.from({ length: segment.steps }, (_, i) => from + i)
  // This line's own, then the next line's pickup at the end of this one.
  const placed = <T extends { step: number }>(
    pick: (rhythm: LineRhythm) => T[],
  ): Placed<T>[] => {
    const own = pick(timed.rhythm).map((item) => {
      return { owner: timed, item, step: item.step }
    })
    const pickup = next
      ? pick(next.rhythm)
          .filter((item) => item.step < 0)
          .map((item) => ({ owner: next, item, step: steps + item.step }))
      : []
    return [...own, ...pickup]
      .filter((p) => p.step >= from && p.step < end)
      .toSorted((a, b) => a.step - b.step)
  }
  const gridStyle = {
    gridTemplateColumns: `repeat(${segment.steps}, minmax(0, 1fr))`,
  }
  const barSteps = stepsPerBar(beatsPerBar)
  // The 16th of the line under the pointer: hovering offers to remove the
  // bar it's in when that's empty, and to add one at the nearest bar line.
  const [hovered, setHovered] = useState<number | null>(null)
  const hoveredStep = isDragging ? null : hovered
  const hoveredBar =
    hoveredStep === null ? null : Math.floor(hoveredStep / barSteps)
  const nearestBarLine =
    hoveredStep === null || line.bars >= MAX_BARS
      ? null
      : Math.min(
          end / barSteps,
          Math.max(from / barSteps, Math.round(hoveredStep / barSteps)),
        )
  // The song's end grows by itself as things are pushed past it.
  const addAt =
    next === null && nearestBarLine === line.bars ? null : nearestBarLine
  const lineId = line.id
  // The 16th of `owner` under a point, which may be in another line's stretch.
  const stepAtFor = (owner: TimedLine) => {
    return ({ x, y }: { x: number; y: number }) => {
      const position = nearestSongPosition({ x, y })
      return position === null ? null : position - owner.start
    }
  }
  const strokeAt = new Map(line.strokes.map((s) => [s.step, s.direction]))
  const keyOf = (owner: string, start: number) => `${owner}:${start}`
  const chordKeyOf = (owner: string, chordId: string) => {
    return `${owner}:chord:${chordId}`
  }

  const placedSyllables = placed((r) => r.syllables)
  const placedChords = placed((r) => r.chords)
  // Empty: nothing of this line's, nor the next line's pickup, in it.
  const removableBar =
    hoveredBar !== null &&
    line.bars > 1 &&
    isBarEmpty({ sheet, lineId, beatsPerBar, bar: hoveredBar }) &&
    ![...placedSyllables, ...placedChords].some((p) => {
      return Math.floor(p.step / barSteps) === hoveredBar
    })
      ? hoveredBar
      : null
  // Where a bar of this segment sits in it, as a share of its width.
  const barStyle = (bar: number) => {
    return {
      left: `${((bar * barSteps - from) / segment.steps) * 100}%`,
      width: `${(barSteps / segment.steps) * 100}%`,
    }
  }

  const selectedStep = (() => {
    if (!selected) return null
    if (selected.kind === 'syllable') {
      return (
        placedSyllables.find((p) => {
          return (
            p.owner.line.id === selected.lineId &&
            p.item.start === selected.start
          )
        })?.step ?? null
      )
    }
    return (
      placedChords.find((p) => {
        return (
          p.owner.line.id === selected.lineId && p.item.id === selected.chordId
        )
      })?.step ?? null
    )
  })()

  const strum = (step: number, direction: StrokeDirection | null) => {
    const { count, bar } = countOf(step)
    onChange(setStroke({ sheet, lineId, beatsPerBar, step, direction }), {
      label: direction
        ? `Strummed ${direction} on ${count}, bar ${bar}`
        : `Cleared the strum on ${count}, bar ${bar}`,
    })
  }

  const join = (owner: TimedLine, start: number) => {
    const { syllables } = owner.rhythm
    const ownerId = owner.line.id
    const previous = syllables.findLast((s) => s.start < start)
    const syllable = syllables.find((s) => s.start === start)
    onChange(joinSyllable({ sheet, lineId: ownerId, beatsPerBar, start }), {
      label: `Joined “${previous?.text ?? ''}${syllable?.text ?? ''}”`,
    })
    if (previous) focusLater(keyOf(ownerId, previous.start))
  }

  return (
    <div className="relative flex h-full flex-col">
      <div
        {...{
          [PLAY_LINE_ATTR]: line.id,
          [POSITION_ATTR]: start + from,
          [STEPS_ATTR]: segment.steps,
        }}
        className="relative font-mono"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const step =
            from +
            Math.floor(
              ((event.clientX - rect.left) / rect.width) * segment.steps,
            )
          setHovered(step)
        }}
        onPointerLeave={() => setHovered(null)}
      >
        <BeatsPlayhead start={start + from} steps={segment.steps} />
        {removableBar === null ? null : (
          <>
            <div
              aria-hidden="true"
              style={barStyle(removableBar)}
              className="pointer-events-none absolute inset-y-0 z-10 rounded border border-dashed border-muted-foreground/40 bg-muted/40"
            />
            <button
              type="button"
              aria-label={`Remove bar ${removableBar + 1} of this line`}
              title="Remove this empty bar; what follows moves back"
              style={{
                left: `${((removableBar * barSteps - from + barSteps / 2) / segment.steps) * 100}%`,
              }}
              onClick={() => {
                onChange(
                  removeBar({ sheet, lineId, beatsPerBar, bar: removableBar }),
                  { label: `Removed bar ${removableBar + 1}` },
                )
                setHovered(null)
              }}
              className={`${BAR_BUTTON_CLASS} -translate-x-1/2 px-1.5`}
            >
              <X className="size-3" aria-hidden="true" />
              Remove bar
            </button>
          </>
        )}
        {addAt === null
          ? null
          : (() => {
              const left = ((addAt * barSteps - from) / segment.steps) * 100
              // Kept inside the row at its edges, centred on the bar line
              // between.
              const place =
                left <= 0
                  ? 'left-0'
                  : left >= 100
                    ? 'right-0'
                    : '-translate-x-1/2'
              return (
                <button
                  type="button"
                  aria-label={`Add a bar before bar ${addAt + 1} of this line`}
                  title="Add a bar here; what follows moves along"
                  style={
                    left > 0 && left < 100 ? { left: `${left}%` } : undefined
                  }
                  onClick={() => {
                    onChange(
                      addBar({ sheet, lineId, beatsPerBar, at: addAt }),
                      {
                        label: `Added a bar at bar ${addAt + 1}`,
                      },
                    )
                  }}
                  className={`${BAR_BUTTON_CLASS} ${place} w-5`}
                >
                  <Plus className="size-3" aria-hidden="true" />
                </button>
              )
            })()}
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

        {/* As tall as a chip even without chords, so the words stay on their
         * own row and line up with the stretches beside them. */}
        <div style={gridStyle} className={`${GRID_CLASS} min-h-7`}>
          {byStep(placedChords, end).map((group) => (
            <div
              key={group.step}
              style={cellStyle(group, from)}
              className="flex min-w-0"
            >
              {group.items.map(({ owner, item: chord, step }) => {
                const { count, bar } = countOf(step)
                const name = capoShape({ name: chord.name, capo })
                const lineId = owner.line.id
                const stepAt = stepAtFor(owner)
                return (
                  <button
                    key={`${lineId}:${chord.id}`}
                    ref={(chip) => chipRef(chordKeyOf(lineId, chord.id), chip)}
                    type="button"
                    aria-label={`Chord ${name}, on ${count}, bar ${bar}`}
                    title={name}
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
                        onDragChange: onDraggingChange,
                        onMove: ({ delta, ripple, dragId }) => {
                          onChange(
                            moveChord({
                              sheet,
                              lineId,
                              beatsPerBar,
                              chordId: chord.id,
                              step: chord.step + delta,
                              ripple,
                            }),
                            {
                              label: `Moved chord ${name}`,
                              group: `drag:${dragId}`,
                              merge: true,
                            },
                          )
                          // The move can land the chip in a new element;
                          // keep focus on it.
                          focusLater(chordKeyOf(lineId, chord.id))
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
                          ripple: event.shiftKey,
                        }),
                        // Nudges in a row undo as one move.
                        {
                          label: `Moved chord ${name}`,
                          group: `nudge:${chord.id}`,
                        },
                      )
                      focusLater(chordKeyOf(lineId, chord.id))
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
          {byStep(placedSyllables, end).map((group) => (
            <div
              key={group.step}
              style={cellStyle(group, from)}
              className="flex min-w-0 gap-1"
            >
              {group.items.map(({ owner, item: syllable, step }) => {
                const { count, bar } = countOf(step)
                const label = `${syllable.text}${syllable.continues ? '-' : ''}`
                const lineId = owner.line.id
                const stepAt = stepAtFor(owner)
                const chipKey = keyOf(lineId, syllable.start)
                if (
                  splitting?.lineId === lineId &&
                  splitting.start === syllable.start
                ) {
                  return (
                    <SyllableSplitter
                      key={chipKey}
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
                        focusLater(chipKey)
                      }}
                      onDone={() => {
                        onSplitting(null)
                        focusLater(chipKey)
                      }}
                    />
                  )
                }
                return (
                  <span
                    key={chipKey}
                    className="group/syllable relative flex min-w-0"
                  >
                    {syllable.isWordStart ? null : (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`Join “${syllable.text}” to the syllable before`}
                        onClick={() => join(owner, syllable.start)}
                        className="absolute top-1/2 -left-2.5 z-20 flex size-4 -translate-y-1/2 items-center justify-center rounded-full bg-background text-muted-foreground opacity-0 shadow-sm ring-1 ring-border transition-opacity group-hover/syllable:opacity-100 hover:text-foreground"
                      >
                        <Link2 className="size-3" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      ref={(chip) => chipRef(chipKey, chip)}
                      type="button"
                      aria-label={`${label}, on ${count}, bar ${bar}`}
                      title={label}
                      onFocus={() => {
                        onSelect({
                          lineId,
                          kind: 'syllable',
                          start: syllable.start,
                        })
                      }}
                      onDoubleClick={() => {
                        if (syllable.text.length > 1) {
                          onSplitting({ lineId, start: syllable.start })
                        }
                      }}
                      onPointerDown={(event) => {
                        startStepDrag({
                          event,
                          stepAt,
                          onDragChange: onDraggingChange,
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
                            focusLater(chipKey)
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
                          focusLater(chipKey)
                        } else if (
                          event.key === 'Enter' &&
                          syllable.text.length > 1
                        ) {
                          event.preventDefault()
                          onSplitting({ lineId, start: syllable.start })
                        } else if (
                          event.key === 'Backspace' &&
                          !syllable.isWordStart
                        ) {
                          event.preventDefault()
                          join(owner, syllable.start)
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
  )
}
