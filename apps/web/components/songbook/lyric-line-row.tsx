'use client'

import { Plus } from 'lucide-react'
import {
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useRef,
  useState,
} from 'react'

import type { LyricLine } from '@/lib/songbook/lyrics'
import { columnToAt, layoutLine } from '@/lib/songbook/chord-layout'
import type { TimedLine } from '@/lib/songbook/timeline'

import { AltLyricLine } from './alt-lyric-line'
import { ChordChip } from './chord-chip'
import { ChordsPlayMarker } from './chords-play-marker'
import { LineNote } from './line-note'
import { SectionLabel } from './section-label'
import { LINE_ATTR } from './use-chord-drag'
import { UNDO_HISTORY_ATTR } from './use-undo-history'

/** The lyric text field of a line, where a double-click plays from. */
export const LYRIC_TEXT_ATTR = 'data-lyric-text'

interface LyricLineRowProps {
  line: LyricLine
  /** The line as it's played, or null if it takes no time. */
  timed: TimedLine | null
  isOnlyLine: boolean
  editingChordId: string | null
  draggingChordId: string | null
  /** The section label was just added, so it takes focus. */
  isNewSection: boolean
  /** The alternate lyrics or note was just added, so it takes focus. */
  isNewAlt: boolean
  isNewNote: boolean
  showPronunciation: boolean
  inputRef: (input: HTMLInputElement | null) => void
  onTextChange: (text: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onPaste: (event: ClipboardEvent<HTMLInputElement>) => void
  /** The character column under `clientX` in `row`, or null if unmeasured. */
  getColumn: (args: { clientX: number; row: HTMLElement }) => number | null
  /** A click on the chord strip, to add a chord at that column. */
  onStripClick: (at: number) => void
  onChordPointerDown: (
    event: PointerEvent<HTMLElement>,
    chordId: string,
  ) => void
  onChordRename: (chordId: string, name: string) => void
  onPronunciationChange: (pronunciation: string) => void
  /** Starts, renames or (with null) removes a section at this line. */
  onSectionChange: (section: string | null) => void
  /** Adds (''), edits or (with null) removes the alternate lyrics. */
  onAltChange: (alt: string | null) => void
  /** Enter in the alternate lyrics: on to the next line. */
  onAltDone: () => void
  /** Adds (''), edits or (with null) removes the note. */
  onNoteChange: (note: string | null) => void
}

const ADD_BUTTON_CLASS =
  'flex h-6 items-center gap-0.5 rounded px-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground'

/** One line of the sheet: a strip of chords over an editable lyric, both in
 * the same monospace font so a column is a `ch`. Chords are drawn over the
 * letter they were placed on (see `layoutLine`), with the words opened up so
 * none touch; while the lyric is typed in (or a chord dragged) it shows
 * as it is, one column per letter. */
export function LyricLineRow({
  line,
  timed,
  isOnlyLine,
  editingChordId,
  draggingChordId,
  isNewSection,
  isNewAlt,
  isNewNote,
  showPronunciation,
  inputRef,
  onTextChange,
  onKeyDown,
  onPaste,
  getColumn,
  onStripClick,
  onChordPointerDown,
  onChordRename,
  onPronunciationChange,
  onSectionChange,
  onAltChange,
  onAltDone,
  onNoteChange,
}: LyricLineRowProps) {
  const lyricRef = useRef<HTMLInputElement | null>(null)
  const [isTyping, setIsTyping] = useState(false)
  const layout = layoutLine({ line })
  const spread = isTyping || draggingChordId ? null : layout
  const isOpenedUp = spread !== null && spread.text !== line.text
  const chordColumn = (chord: { id: string; at: number }) => {
    return spread ? (spread.chordColumns.get(chord.id) ?? chord.at) : chord.at
  }
  const toColumn = (at: number) => {
    if (!spread) return at
    const end = line.text.length
    return at <= end
      ? (spread.columns[at] ?? at)
      : at - end + spread.text.length
  }
  const widest = Math.max(
    spread?.text.length ?? line.text.length,
    ...line.chords.map(chordColumn),
  )
  // The hint note stays at its last column while fading out.
  const [hint, setHint] = useState<{ at: number; isVisible: boolean }>({
    at: 0,
    isVisible: false,
  })

  function columnUnder(event: MouseEvent<HTMLElement>): number | null {
    const row = event.currentTarget.parentElement
    if (event.target !== event.currentTarget || !row) return null
    return getColumn({ clientX: event.clientX, row })
  }

  function hideHint(): void {
    setHint((prev) => ({ ...prev, isVisible: false }))
  }

  function handleStripMove(event: MouseEvent<HTMLElement>): void {
    const at = draggingChordId ? null : columnUnder(event)
    if (at === null) hideHint()
    else setHint({ at, isVisible: true })
  }

  return (
    <div
      className={`group/line relative ${line.section ? 'mt-4 first:mt-0' : ''}`}
    >
      {line.section === null || line.alt === null || line.note === null ? (
        <div className="absolute top-0 right-0 z-20 flex opacity-0 transition-opacity group-hover/line:opacity-100 focus-within:opacity-100">
          {line.section === null ? (
            <button
              type="button"
              onClick={() => onSectionChange('Verse')}
              className={ADD_BUTTON_CLASS}
            >
              <Plus className="size-3" />
              Section
            </button>
          ) : null}
          {line.alt === null ? (
            <button
              type="button"
              onClick={() => onAltChange('')}
              title="Other words sung to this line"
              className={ADD_BUTTON_CLASS}
            >
              <Plus className="size-3" />
              Alt
            </button>
          ) : null}
          {line.note === null ? (
            <button
              type="button"
              onClick={() => onNoteChange('')}
              title="A direction for this line, e.g. x2"
              className={ADD_BUTTON_CLASS}
            >
              <Plus className="size-3" />
              Note
            </button>
          ) : null}
        </div>
      ) : null}
      {line.section === null ? null : (
        <SectionLabel
          key={line.section}
          section={line.section}
          isNew={isNewSection}
          onRename={onSectionChange}
          onRemove={() => onSectionChange(null)}
          onDone={() => lyricRef.current?.focus()}
        />
      )}
      {/* The note sits outside the scrolling lyric, which would clip it. */}
      <div className="relative">
        {line.note === null ? null : (
          <LineNote
            note={line.note}
            isNew={isNewNote}
            onChange={onNoteChange}
            onRemove={() => onNoteChange(null)}
            onDone={() => lyricRef.current?.focus()}
          />
        )}
        {/* -ml-1 pl-1: room for a column-0 chip (-ml-1) so its ring isn't clipped */}
        <div className="-ml-1 overflow-x-auto pl-1">
          <div
            {...{ [LINE_ATTR]: line.id }}
            className="relative w-full font-mono text-sm"
            style={{ minWidth: `${widest + 4}ch` }}
          >
            {timed ? (
              <ChordsPlayMarker timed={timed} toColumn={toColumn} />
            ) : null}
            <div
              onClick={(e) => {
                const column = columnUnder(e)
                if (column === null) return
                onStripClick(spread ? columnToAt({ spread, column }) : column)
              }}
              onMouseMove={handleStripMove}
              onMouseLeave={hideHint}
              // The ♪ hint stands in for the cursor, except while dragging.
              className={`relative h-6 rounded hover:bg-muted/60 ${
                draggingChordId ? 'cursor-grabbing' : 'cursor-none'
              }`}
            >
              <span
                aria-hidden="true"
                style={{ left: `${hint.at}ch` }}
                className={`pointer-events-none absolute top-0 leading-6 font-bold text-blue-500/70 transition-opacity duration-150 select-none ${
                  hint.isVisible ? 'opacity-100' : 'opacity-0'
                }`}
              >
                ♪
              </span>
              {line.chords.map((chord) => (
                <ChordChip
                  key={chord.id}
                  chord={chord}
                  column={chordColumn(chord)}
                  isEditing={chord.id === editingChordId}
                  isDragging={chord.id === draggingChordId}
                  onPointerDown={(e) => onChordPointerDown(e, chord.id)}
                  onRename={(name) => onChordRename(chord.id, name)}
                />
              ))}
            </div>
            {isOpenedUp ? (
              // Shown over the lyric until it's typed in; dashes are muted.
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-6 py-0.5 whitespace-pre text-foreground"
              >
                {spread.runs.map((run, i) => {
                  return run.isFiller ? (
                    <span key={i} className="text-muted-foreground/60">
                      {run.text}
                    </span>
                  ) : (
                    run.text
                  )
                })}
              </div>
            ) : null}
            <input
              ref={(input) => {
                lyricRef.current = input
                inputRef(input)
              }}
              value={line.text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onFocus={() => setIsTyping(true)}
              onBlur={() => setIsTyping(false)}
              {...{ [UNDO_HISTORY_ATTR]: '', [LYRIC_TEXT_ATTR]: '' }}
              spellCheck
              aria-label="Lyric line"
              placeholder={isOnlyLine ? 'Start typing lyrics…' : undefined}
              className={`block w-full bg-transparent px-0 py-0.5 outline-none placeholder:text-muted-foreground ${
                isOpenedUp ? 'text-transparent' : 'text-foreground'
              }`}
            />
          </div>
        </div>
      </div>
      {showPronunciation && (
        <input
          value={line.pronunciation ?? ''}
          onChange={(e) => onPronunciationChange(e.target.value)}
          {...{ [UNDO_HISTORY_ATTR]: '' }}
          spellCheck={false}
          aria-label="Pronunciation"
          placeholder="Pronunciation"
          className="block w-full bg-transparent pb-1 text-xs text-muted-foreground italic outline-none placeholder:text-muted-foreground/40"
        />
      )}
      {line.alt === null ? null : (
        <AltLyricLine
          alt={line.alt}
          isNew={isNewAlt}
          onChange={onAltChange}
          onRemove={() => onAltChange(null)}
          onDone={onAltDone}
        />
      )}
    </div>
  )
}
