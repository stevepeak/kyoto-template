'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { capoShape } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'
import { countAt, LINE_STEPS, lineRhythm } from '@/lib/songbook/rhythm'
import { lineStart, type Timeline } from '@/lib/songbook/timeline'

import {
  PLAY_LINE_ATTR,
  RhythmLine,
  RULER_ATTR,
  type RhythmTarget,
} from './rhythm-line'
import { usePlayGesture } from './use-play-gesture'
import type { ChangeOptions } from './use-undo-history'

interface RhythmEditorProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
  timeline: Timeline
}

/** Where the focused syllable or chord lands, e.g. `“air” on 2 · bar 1`. */
function describe(args: {
  sheet: LyricSheet
  target: RhythmTarget | null
  capo: number
}): string | null {
  const { target } = args
  const line = args.sheet.lines.find((l) => l.id === target?.lineId)
  if (!target || !line) return null
  const { syllables, chords } = lineRhythm(line)
  const found =
    target.kind === 'syllable'
      ? syllables.find((s) => s.start === target.start)
      : chords.find((c) => c.id === target.chordId)
  if (!found) return null
  const name =
    'text' in found
      ? found.text
      : capoShape({ name: found.name, capo: args.capo })
  const { count, bar } = countAt(found.step)
  return `“${name}” on ${count} · bar ${bar}`
}

/** The lyric sheet laid out in time, for placing syllables and chords on the
 * beat. The words are edited in the Lyrics view; this only moves them. */
export function RhythmEditor({
  sheet,
  onChange,
  capo,
  timeline,
}: RhythmEditorProps) {
  const [selected, setSelected] = useState<RhythmTarget | null>(null)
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

  const readout = describe({ sheet, target: selected, capo })

  // Double-click the ruler or between chips to play from there; the chips
  // keep double-click for splitting. Dragging along the ruler loops.
  const gesture = usePlayGesture({
    canStart: (target) => !target.closest('button, input'),
    canDragLoop: (target) => {
      return Boolean(target.closest(`[${CSS.escape(RULER_ATTR)}]`))
    },
    positionAt: ({ clientX, target }) => {
      const grid = target.closest(`[${CSS.escape(PLAY_LINE_ATTR)}]`)
      const lineId = grid?.getAttribute(PLAY_LINE_ATTR)
      if (!grid || !lineId) return null
      const start = lineStart({ timeline, lineId })
      if (start === null) return null
      const rect = grid.getBoundingClientRect()
      const step = Math.floor(((clientX - rect.left) / rect.width) * LINE_STEPS)
      return start + Math.min(LINE_STEPS - 1, Math.max(0, step))
    },
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3" {...gesture}>
        {sheet.lines.map((line) => (
          <RhythmLine
            key={line.id}
            sheet={sheet}
            line={line}
            start={lineStart({ timeline, lineId: line.id })}
            onChange={onChange}
            capo={capo}
            selected={selected}
            onSelect={setSelected}
            splittingStart={
              splitting?.lineId === line.id ? splitting.start : null
            }
            onSplitting={(start) => {
              setSplitting(start === null ? null : { lineId: line.id, start })
            }}
            chipRef={(key, chip) => {
              if (chip) chipsRef.current.set(key, chip)
              else chipsRef.current.delete(key)
            }}
            focusLater={(key) => {
              pendingFocusRef.current = key
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>Drag to move · Shift moves the rest of the line</span>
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
