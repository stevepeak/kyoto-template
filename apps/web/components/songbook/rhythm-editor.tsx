'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import type { LyricSheet } from '@/lib/songbook/lyrics'
import { stepsPerBar } from '@/lib/songbook/rhythm'
import { beatRows, type Timeline } from '@/lib/songbook/timeline'

import { RhythmGuide } from './rhythm-guide'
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
  // Off until the song has strums or the switch is flipped.
  const [strumsChoice, setStrumsChoice] = useState<boolean | null>(null)
  const isShowingStrums =
    strumsChoice ?? sheet.lines.some((l) => l.strokes.length > 0)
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
      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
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
            onChange={setStrumsChoice}
          />
        </div>
        <div className="ml-auto">
          <RhythmGuide />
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
              className="overflow-x-auto"
            >
              <div style={{ minWidth: `${barsPerRow * REM_PER_BAR}rem` }}>
                {/* Sections and notes sit above the bars, over where their
                 * line starts. */}
                {hasLabels ? (
                  <div className="flex px-1">
                    {row.map((segment) => {
                      const { line } = segment.timed
                      const isStart = segment.from === 0
                      return (
                        <div
                          key={`${line.id}:${segment.from}`}
                          style={{
                            width: `${(segment.steps / rowSteps) * 100}%`,
                          }}
                          className="flex h-5 items-baseline gap-2 text-xs leading-5 text-muted-foreground"
                        >
                          <span className="truncate font-semibold tracking-wide uppercase">
                            {isStart ? line.section : null}
                          </span>
                          {isStart && line.note ? (
                            <span className="ml-auto truncate italic">
                              {line.note}
                            </span>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                ) : null}
                <div className="flex rounded-md bg-card p-1">
                  {row.map((segment) => {
                    const { line } = segment.timed
                    const index = timeline.lines.indexOf(segment.timed)
                    return (
                      <div
                        key={`${line.id}:${segment.from}`}
                        style={{
                          width: `${(segment.steps / rowSteps) * 100}%`,
                        }}
                      >
                        <RhythmLine
                          sheet={sheet}
                          segment={segment}
                          next={timeline.lines[index + 1] ?? null}
                          beatsPerBar={beatsPerBar}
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
            </div>
          )
        })}
      </div>
    </div>
  )
}
