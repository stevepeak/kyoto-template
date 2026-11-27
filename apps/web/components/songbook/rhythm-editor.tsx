'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { capoShape } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'
import { countAt, stepsPerBar } from '@/lib/songbook/rhythm'
import { beatRows, type Timeline } from '@/lib/songbook/timeline'

import {
  PLAY_LINE_ATTR,
  RhythmLine,
  RULER_ATTR,
  type RhythmTarget,
  songPositionAt,
} from './rhythm-line'
import { ToggleSwitch } from './toggle-switch'
import { usePlayGesture } from './use-play-gesture'
import type { ChangeOptions } from './use-undo-history'

interface RhythmEditorProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
  /** Laid out in the song's time signature (`timeline.beatsPerBar`). */
  timeline: Timeline
  onBeatsPerBarChange: (beatsPerBar: number) => void
  /** How many bars each row shows. */
  barsPerRow: number
  onBarsPerRowChange: (barsPerRow: number) => void
}

const BARS_PER_ROW_CHOICES = [1, 2, 3, 4, 6, 8]
/** Time signatures, as beats in a bar of quarter notes: 2/4 … 7/4. */
const BEATS_PER_BAR_CHOICES = [2, 3, 4, 5, 6, 7]
/** Wide enough per bar that a 16th fits a chip's first letter. */
const REM_PER_BAR = 22

/** Where the focused syllable or chord lands, e.g. `“air” on 2 · bar 1`, or
 * `“It” on 4& · pickup` when it's sung before its line starts. */
function describe(args: {
  timeline: Timeline
  target: RhythmTarget | null
  capo: number
}): string | null {
  const { target } = args
  const timed = args.timeline.lines.find((t) => t.line.id === target?.lineId)
  if (!target || !timed) return null
  const { beatsPerBar } = args.timeline
  const { syllables, chords } = timed.rhythm
  const found =
    target.kind === 'syllable'
      ? syllables.find((s) => s.start === target.start)
      : chords.find((c) => c.id === target.chordId)
  if (!found) return null
  const name =
    'text' in found
      ? found.text
      : capoShape({ name: found.name, capo: args.capo })
  const { count, bar } = countAt({ step: found.step, beatsPerBar })
  return `“${name}” on ${count} · ${found.step < 0 ? 'pickup' : `bar ${bar}`}`
}

/** The lyric sheet laid out in time, for placing syllables and chords on the
 * beat. The words are edited in the Lyrics view; this only moves them. */
export function RhythmEditor({
  sheet,
  onChange,
  capo,
  timeline,
  onBeatsPerBarChange,
  barsPerRow,
  onBarsPerRowChange,
}: RhythmEditorProps) {
  const { beatsPerBar } = timeline
  const [selected, setSelected] = useState<RhythmTarget | null>(null)
  const [isShowingStrums, setIsShowingStrums] = useState(true)
  const [splitting, setSplitting] = useState<{
    lineId: string
    start: number
  } | null>(null)
  const chipsRef = useRef(new Map<string, HTMLElement>())
  const pendingFocusRef = useRef<string | null>(null)

  // Focus moves after the chips it targets have rendered.
  useLayoutEffect(() => {
    const key = pendingFocusRef.current
    if (!key) return
    pendingFocusRef.current = null
    chipsRef.current.get(key)?.focus()
  })

  const readout = describe({ timeline, target: selected, capo })

  // Double-click the ruler or between chips to play from there; the chips
  // keep double-click for splitting. Dragging along the ruler loops.
  const gesture = usePlayGesture({
    canStart: (target) => !target.closest('button, input'),
    canDragLoop: (target) => {
      return Boolean(target.closest(`[${CSS.escape(RULER_ATTR)}]`))
    },
    positionAt: ({ clientX, target }) => {
      const grid = target.closest(`[${CSS.escape(PLAY_LINE_ATTR)}]`)
      if (!grid) return null
      const rect = grid.getBoundingClientRect()
      return songPositionAt({ x: clientX, y: rect.top + rect.height / 2 })
    },
  })

  const rows = beatRows({ timeline, barsPerRow })
  const rowSteps = barsPerRow * stepsPerBar(beatsPerBar)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 self-start text-sm text-muted-foreground">
        <label className="flex items-center gap-2">
          Time
          <select
            value={beatsPerBar}
            onChange={(event) => {
              onBeatsPerBarChange(Number(event.target.value))
            }}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm text-foreground"
          >
            {BEATS_PER_BAR_CHOICES.map((beats) => (
              <option key={beats} value={beats}>
                {beats}/4
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2">
          Bars per row
          <select
            value={barsPerRow}
            onChange={(event) => onBarsPerRowChange(Number(event.target.value))}
            className="rounded-md border border-input bg-background px-2 py-1 text-sm text-foreground"
          >
            {BARS_PER_ROW_CHOICES.map((bars) => (
              <option key={bars} value={bars}>
                {bars}
              </option>
            ))}
          </select>
        </label>
        {/* The switch fills its parent, so this sets its width. */}
        <div className="w-28">
          <ToggleSwitch
            label="Strums"
            isOn={isShowingStrums}
            onChange={setIsShowingStrums}
          />
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Write some lyrics or chords in Chords to place them on the beat here.
        </p>
      ) : null}
      <div className="flex flex-col gap-3" {...gesture}>
        {rows.map((row) => {
          const hasLabels = row.some(
            (s) => s.from === 0 && (s.timed.line.section || s.timed.line.note),
          )
          return (
            <div
              key={`${row[0]?.timed.line.id}:${row[0]?.from}`}
              className="overflow-x-auto rounded-md bg-card px-1 pt-1 pb-1"
            >
              <div
                style={{ minWidth: `${barsPerRow * REM_PER_BAR}rem` }}
                className="flex"
              >
                {row.map((segment) => {
                  const { line } = segment.timed
                  const index = timeline.lines.indexOf(segment.timed)
                  return (
                    <div
                      key={`${line.id}:${segment.from}`}
                      style={{ width: `${(segment.steps / rowSteps) * 100}%` }}
                    >
                      <RhythmLine
                        sheet={sheet}
                        segment={segment}
                        next={timeline.lines[index + 1] ?? null}
                        beatsPerBar={beatsPerBar}
                        hasLabels={hasLabels}
                        isShowingStrums={isShowingStrums}
                        onChange={onChange}
                        capo={capo}
                        selected={selected}
                        onSelect={setSelected}
                        splitting={splitting}
                        onSplitting={setSplitting}
                        chipRef={(key, chip) => {
                          if (chip) chipsRef.current.set(key, chip)
                          else chipsRef.current.delete(key)
                        }}
                        focusLater={(key) => {
                          pendingFocusRef.current = key
                        }}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Drag to move · Shift moves the rest of the line</span>
        <span>Add or remove bars at the end of each line; drag into them</span>
        <span>
          Drag a line's first word back into the line before for a pickup
        </span>
        <span>Click under a chord to strum ↓ then ↑</span>
        <span>Double-click or Enter to split a word</span>
        <span>Backspace joins it back</span>
        <span>⌘Z undo · ⇧⌘Z redo</span>
        <span>Double-click the count to play from there · drag it to loop</span>
        {readout && (
          <span className="ml-auto font-medium text-blue-700 dark:text-blue-400">
            {readout}
          </span>
        )}
      </div>
    </div>
  )
}
