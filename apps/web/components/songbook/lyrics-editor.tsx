'use client'

import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'

import { capoShape, concertChord } from '@/lib/songbook/chords'
import {
  addChord,
  insertText,
  type LyricSheet,
  mergeWithPrevious,
  placeChord,
  renameChord,
  setLineText,
  setPronunciation,
  setSection,
  splitLine,
} from '@/lib/songbook/lyrics'

import { LyricLineRow } from './lyric-line-row'
import { columnAt, useChordDrag } from './use-chord-drag'

interface LyricsEditorProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet) => void
  /** Each line shows an editable pronunciation under its lyric. */
  showPronunciation: boolean
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
}

/** Chords over lyrics, where chords are dragged into place rather than
 * spaced out by hand. Lines behave like one text area: Enter splits, Backspace
 * at the start joins, arrows move between lines. */
export function LyricsEditor({
  sheet,
  onChange,
  showPronunciation,
  capo,
}: LyricsEditorProps) {
  const measureRef = useRef<HTMLSpanElement>(null)
  const inputsRef = useRef(new Map<string, HTMLInputElement>())
  const pendingFocusRef = useRef<{ lineId: string; caret: number } | null>(null)
  const [editingChordId, setEditingChordId] = useState<string | null>(null)
  const [newSectionLineId, setNewSectionLineId] = useState<string | null>(null)

  const { drag, startDrag } = useChordDrag({
    measureRef,
    onDrop: (drop) => onChange(placeChord({ sheet, ...drop })),
    onClick: setEditingChordId,
  })
  // While dragging, show the chord at its drop target.
  const placed = drag ? placeChord({ sheet, ...drag }) : sheet
  // The sheet stores chords as they sound; with a capo, show the shapes.
  const shown: LyricSheet = capo
    ? {
        lines: placed.lines.map((line) => ({
          ...line,
          chords: line.chords.map((c) => ({
            ...c,
            name: capoShape({ name: c.name, capo }),
          })),
        })),
      }
    : placed

  // Focus moves after the lines it targets have rendered.
  useLayoutEffect(() => {
    const focus = pendingFocusRef.current
    if (!focus) return
    pendingFocusRef.current = null
    const input = inputsRef.current.get(focus.lineId)
    input?.focus()
    input?.setSelectionRange(focus.caret, focus.caret)
  })

  const commit = (next: {
    sheet: LyricSheet
    lineId: string
    caret: number
  }) => {
    pendingFocusRef.current = { lineId: next.lineId, caret: next.caret }
    onChange(next.sheet)
  }

  const handleKeyDown = (
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ) => {
    const input = event.currentTarget
    const line = sheet.lines[index]
    if (!line) return
    const caret = input.selectionStart ?? 0
    const hasSelection = caret !== input.selectionEnd

    if (event.key === 'Enter') {
      event.preventDefault()
      const split = splitLine({ sheet, lineId: line.id, at: caret })
      commit({ ...split, caret: 0 })
    } else if (event.key === 'Backspace' && caret === 0 && !hasSelection) {
      // Like a heading: the first Backspace drops the section label.
      if (line.section !== null) {
        event.preventDefault()
        onChange(setSection({ sheet, lineId: line.id, section: null }))
        return
      }
      const merged = mergeWithPrevious({ sheet, lineId: line.id })
      if (!merged) return
      event.preventDefault()
      commit(merged)
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const target = sheet.lines[index + (event.key === 'ArrowUp' ? -1 : 1)]
      if (!target) return
      event.preventDefault()
      const input = inputsRef.current.get(target.id)
      const column = Math.min(caret, target.text.length)
      input?.focus()
      input?.setSelectionRange(column, column)
    }
  }

  return (
    <div className="relative flex flex-col gap-1">
      {/* One monospace character, to convert pointer pixels to columns. */}
      <span
        ref={measureRef}
        aria-hidden="true"
        className="invisible absolute font-mono text-sm"
      >
        0
      </span>
      {shown.lines.map((line, index) => (
        <LyricLineRow
          key={line.id}
          line={line}
          isOnlyLine={shown.lines.length === 1}
          editingChordId={editingChordId}
          draggingChordId={drag?.chordId ?? null}
          isNewSection={line.id === newSectionLineId}
          showPronunciation={showPronunciation}
          inputRef={(input) => {
            if (input) inputsRef.current.set(line.id, input)
            else inputsRef.current.delete(line.id)
          }}
          onTextChange={(text) => {
            onChange(setLineText({ sheet, lineId: line.id, text }))
          }}
          onKeyDown={(e) => handleKeyDown(e, index)}
          onPaste={(e) => {
            const text = e.clipboardData.getData('text/plain')
            if (!/\r?\n/.test(text)) return
            e.preventDefault()
            const input = e.currentTarget
            commit(
              insertText({
                sheet,
                lineId: line.id,
                start: input.selectionStart ?? 0,
                end: input.selectionEnd ?? 0,
                text,
              }),
            )
          }}
          getColumn={({ clientX, row }) => {
            const charWidth = measureRef.current?.getBoundingClientRect().width
            if (!charWidth) return null
            return columnAt({ line: row, clientX, charWidth })
          }}
          onStripClick={(at) => {
            const added = addChord({ sheet, lineId: line.id, at })
            onChange(added.sheet)
            setEditingChordId(added.chordId)
          }}
          onChordPointerDown={startDrag}
          onChordRename={(chordId, name) => {
            setEditingChordId(null)
            // A shape typed with the capo on is stored as it sounds.
            onChange(
              renameChord({
                sheet,
                chordId,
                name: concertChord({ name: name.trim(), capo }),
              }),
            )
          }}
          onPronunciationChange={(pronunciation) => {
            onChange(
              setPronunciation({ sheet, lineId: line.id, pronunciation }),
            )
          }}
          onSectionChange={(section) => {
            setNewSectionLineId(line.section === null ? line.id : null)
            onChange(setSection({ sheet, lineId: line.id, section }))
          }}
        />
      ))}
    </div>
  )
}
