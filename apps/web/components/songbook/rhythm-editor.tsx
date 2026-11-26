'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { capoShape } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'
import { countAt, lineRhythm } from '@/lib/songbook/rhythm'

import { RhythmLine, type RhythmTarget } from './rhythm-line'
import type { ChangeOptions } from './use-undo-history'

interface RhythmEditorProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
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
export function RhythmEditor({ sheet, onChange, capo }: RhythmEditorProps) {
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

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {sheet.lines.map((line) => (
          <RhythmLine
            key={line.id}
            sheet={sheet}
            line={line}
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
        <span>Double-click or Enter to split a word</span>
        <span>Backspace joins it back</span>
        <span>⌘Z undo · ⇧⌘Z redo</span>
        {readout && (
          <span className="ml-auto font-medium text-blue-700 dark:text-blue-400">
            {readout}
          </span>
        )}
      </div>
    </div>
  )
}
