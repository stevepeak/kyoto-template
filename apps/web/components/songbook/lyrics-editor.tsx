'use client'

import { Speech } from 'lucide-react'
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'

import { capoShape, concertChord } from '@/lib/songbook/chords'
import {
  addChord,
  insertText,
  type LyricSheet,
  mergeWithPrevious,
  placeChord,
  renameChord,
  setAlt,
  setLineText,
  setNote,
  setPronunciation,
  setSection,
  splitLine,
} from '@/lib/songbook/lyrics'
import { stepAtColumn, type Timeline } from '@/lib/songbook/timeline'

import { LYRIC_TEXT_ATTR, LyricLineRow } from './lyric-line-row'
import { columnAt, LINE_ATTR, useChordDrag } from './use-chord-drag'
import { usePlayGesture } from './use-play-gesture'
import type { ChangeOptions } from './use-undo-history'

interface LyricsEditorProps {
  sheet: LyricSheet
  onChange: (sheet: LyricSheet, change: ChangeOptions) => void
  /** Each line shows an editable pronunciation under its lyric. */
  showPronunciation: boolean
  onShowPronunciationChange: (isShown: boolean) => void
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
  timeline: Timeline
}

/** Chords over lyrics, where chords are dragged into place rather than
 * spaced out by hand. Lines behave like one text area: Enter splits, Backspace
 * at the start joins, arrows move between lines. */
export function LyricsEditor({
  sheet,
  onChange,
  showPronunciation,
  onShowPronunciationChange,
  capo,
  timeline,
}: LyricsEditorProps) {
  const { beatsPerBar } = timeline
  const measureRef = useRef<HTMLSpanElement>(null)
  const inputsRef = useRef(new Map<string, HTMLInputElement>())
  const pendingFocusRef = useRef<{ lineId: string; caret: number } | null>(null)
  const [editingChordId, setEditingChordId] = useState<string | null>(null)
  const [newSectionLineId, setNewSectionLineId] = useState<string | null>(null)
  // Just added, so they take focus.
  const [newAltLineId, setNewAltLineId] = useState<string | null>(null)
  const [newNoteLineId, setNewNoteLineId] = useState<string | null>(null)

  // Chords are named in the change list as they're shown, capo and all.
  const chordName = (chordId: string) => {
    const chord = sheet.lines
      .flatMap((line) => line.chords)
      .find((c) => c.id === chordId)
    return chord ? capoShape({ name: chord.name, capo }) : ''
  }

  const { drag, startDrag } = useChordDrag({
    measureRef,
    onDrop: (drop) => {
      onChange(placeChord({ sheet, ...drop, beatsPerBar }), {
        label: `Moved chord ${chordName(drop.chordId)}`,
      })
    },
    onClick: setEditingChordId,
  })
  // While dragging, show the chord at its drop target.
  const placed = drag ? placeChord({ sheet, ...drag, beatsPerBar }) : sheet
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

  // Double-click a lyric to play from that syllable (the word still selects);
  // the chord strip keeps its clicks for adding chords.
  const gesture = usePlayGesture({
    canStart: (target) => target.hasAttribute(LYRIC_TEXT_ATTR),
    positionAt: ({ clientX, target }) => {
      const row = target.closest<HTMLElement>(`[${CSS.escape(LINE_ATTR)}]`)
      const timed = timeline.lines.find((t) => {
        return t.line.id === row?.getAttribute(LINE_ATTR)
      })
      const charWidth = measureRef.current?.getBoundingClientRect().width
      if (!row || !timed || !charWidth) return null
      const column = columnAt({ line: row, clientX, charWidth })
      return timed.start + stepAtColumn({ ...timed, column })
    },
  })

  // Focus moves after the lines it targets have rendered.
  useLayoutEffect(() => {
    const focus = pendingFocusRef.current
    if (!focus) return
    pendingFocusRef.current = null
    const input = inputsRef.current.get(focus.lineId)
    input?.focus()
    input?.setSelectionRange(focus.caret, focus.caret)
  })

  const commit = (
    next: { sheet: LyricSheet; lineId: string; caret: number },
    change: ChangeOptions,
  ) => {
    pendingFocusRef.current = { lineId: next.lineId, caret: next.caret }
    onChange(next.sheet, change)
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
      const split = splitLine({
        sheet,
        lineId: line.id,
        at: caret,
        beatsPerBar,
      })
      commit({ ...split, caret: 0 }, { label: `Split line ${index + 1}` })
    } else if (event.key === 'Backspace' && caret === 0 && !hasSelection) {
      // Like a heading: the first Backspace drops the section label.
      if (line.section !== null) {
        event.preventDefault()
        onChange(setSection({ sheet, lineId: line.id, section: null }), {
          label: `Removed section ${line.section}`,
        })
        return
      }
      const merged = mergeWithPrevious({ sheet, lineId: line.id, beatsPerBar })
      if (!merged) return
      event.preventDefault()
      commit(merged, { label: `Joined line ${index + 1} to the one above` })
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
    <div className="relative flex flex-col gap-1" {...gesture}>
      {/* One monospace character, to convert pointer pixels to columns. */}
      <span
        ref={measureRef}
        aria-hidden="true"
        className="invisible absolute font-mono text-sm"
      >
        0
      </span>
      <button
        type="button"
        aria-pressed={showPronunciation}
        onClick={() => onShowPronunciationChange(!showPronunciation)}
        className="inline-flex items-center gap-1 self-end text-xs text-muted-foreground/70 transition-colors hover:text-foreground"
      >
        <Speech className="h-3.5 w-3.5" aria-hidden="true" />
        {showPronunciation ? 'Hide' : 'Show'} pronunciation
      </button>
      {shown.lines.map((line, index) => (
        <LyricLineRow
          key={line.id}
          line={line}
          beatsPerBar={beatsPerBar}
          timed={timeline.lines.find((t) => t.line.id === line.id) ?? null}
          isOnlyLine={shown.lines.length === 1}
          editingChordId={editingChordId}
          draggingChordId={drag?.chordId ?? null}
          isNewSection={line.id === newSectionLineId}
          isNewAlt={line.id === newAltLineId}
          isNewNote={line.id === newNoteLineId}
          showPronunciation={showPronunciation}
          inputRef={(input) => {
            if (input) inputsRef.current.set(line.id, input)
            else inputsRef.current.delete(line.id)
          }}
          onTextChange={(text) => {
            onChange(setLineText({ sheet, lineId: line.id, text }), {
              label: `Edited line ${index + 1}`,
              group: `text:${line.id}`,
            })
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
                beatsPerBar,
              }),
              { label: `Pasted lyrics into line ${index + 1}` },
            )
          }}
          getColumn={({ clientX, row }) => {
            const charWidth = measureRef.current?.getBoundingClientRect().width
            if (!charWidth) return null
            return columnAt({ line: row, clientX, charWidth })
          }}
          onStripClick={(at) => {
            const added = addChord({ sheet, lineId: line.id, at, beatsPerBar })
            onChange(added.sheet, {
              label: `Added a chord to line ${index + 1}`,
              group: `chord:${added.chordId}`,
            })
            setEditingChordId(added.chordId)
          }}
          onChordPointerDown={startDrag}
          onChordRename={(chordId, name) => {
            setEditingChordId(null)
            const shape = name.trim()
            const isNew = chordName(chordId) === ''
            // A shape typed with the capo on is stored as it sounds.
            onChange(
              renameChord({
                sheet,
                chordId,
                name: concertChord({ name: shape, capo }),
              }),
              {
                label: !shape
                  ? `Removed chord ${chordName(chordId)}`
                  : isNew
                    ? `Added chord ${shape} to line ${index + 1}`
                    : `Changed chord ${chordName(chordId)} to ${shape}`,
                // Named once added, it's still the one step.
                ...(isNew && { group: `chord:${chordId}`, merge: true }),
              },
            )
          }}
          onPronunciationChange={(pronunciation) => {
            onChange(
              setPronunciation({ sheet, lineId: line.id, pronunciation }),
              {
                label: `Edited pronunciation of line ${index + 1}`,
                group: `pronunciation:${line.id}`,
              },
            )
          }}
          onSectionChange={(section) => {
            setNewSectionLineId(line.section === null ? line.id : null)
            onChange(setSection({ sheet, lineId: line.id, section }), {
              label:
                section === null
                  ? `Removed section ${line.section}`
                  : line.section === null
                    ? `Added section ${section}`
                    : `Renamed section ${line.section} to ${section}`,
            })
          }}
          onAltChange={(alt) => {
            const isNew = line.alt === null
            setNewAltLineId(isNew ? line.id : null)
            onChange(setAlt({ sheet, lineId: line.id, alt }), {
              label:
                alt === null
                  ? `Removed alternate lyrics from line ${index + 1}`
                  : isNew
                    ? `Added alternate lyrics to line ${index + 1}`
                    : `Edited alternate lyrics of line ${index + 1}`,
              // Adding and then typing them is one step.
              ...(alt !== null && { group: `alt:${line.id}` }),
            })
          }}
          onAltDone={() => {
            const next = sheet.lines[index + 1] ?? line
            const caret = next === line ? line.text.length : 0
            const input = inputsRef.current.get(next.id)
            input?.focus()
            input?.setSelectionRange(caret, caret)
          }}
          onNoteChange={(note) => {
            const isNew = line.note === null
            setNewNoteLineId(isNew ? line.id : null)
            onChange(setNote({ sheet, lineId: line.id, note }), {
              label:
                note === null
                  ? `Removed note from line ${index + 1}`
                  : isNew
                    ? `Added a note to line ${index + 1}`
                    : `Edited note of line ${index + 1}`,
              ...(note !== null && { group: `note:${line.id}` }),
            })
          }}
        />
      ))}
    </div>
  )
}
