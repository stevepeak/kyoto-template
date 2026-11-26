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
import type { TimedLine } from '@/lib/songbook/timeline'

import { ChordChip } from './chord-chip'
import { ChordsPlayMarker } from './chords-play-marker'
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
}

/** One line of the sheet: a strip of chords over an editable lyric. Both use
 * the same monospace font, so a chord's `at` is its column in `ch`. */
export function LyricLineRow({
  line,
  timed,
  isOnlyLine,
  editingChordId,
  draggingChordId,
  isNewSection,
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
}: LyricLineRowProps) {
  const lyricRef = useRef<HTMLInputElement | null>(null)
  const widest = Math.max(line.text.length, ...line.chords.map((c) => c.at))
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
      {line.section === null ? (
        <button
          type="button"
          onClick={() => onSectionChange('Verse')}
          className="absolute top-0 right-0 z-10 flex h-6 items-center gap-0.5 rounded px-1.5 text-xs text-muted-foreground opacity-0 transition-opacity group-hover/line:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
        >
          <Plus className="size-3" />
          Section
        </button>
      ) : (
        <SectionLabel
          key={line.section}
          section={line.section}
          isNew={isNewSection}
          onRename={onSectionChange}
          onRemove={() => onSectionChange(null)}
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
          {timed ? <ChordsPlayMarker timed={timed} /> : null}
          <div
            onClick={(e) => {
              const at = columnUnder(e)
              if (at !== null) onStripClick(at)
            }}
            onMouseMove={handleStripMove}
            onMouseLeave={hideHint}
            className="relative h-6 cursor-none rounded hover:bg-muted/60"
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
                isEditing={chord.id === editingChordId}
                isDragging={chord.id === draggingChordId}
                onPointerDown={(e) => onChordPointerDown(e, chord.id)}
                onRename={(name) => onChordRename(chord.id, name)}
              />
            ))}
          </div>
          <input
            ref={(input) => {
              lyricRef.current = input
              inputRef(input)
            }}
            value={line.text}
            onChange={(e) => onTextChange(e.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            {...{ [UNDO_HISTORY_ATTR]: '', [LYRIC_TEXT_ATTR]: '' }}
            spellCheck
            aria-label="Lyric line"
            placeholder={isOnlyLine ? 'Start typing lyrics…' : undefined}
            className="block w-full bg-transparent px-0 py-0.5 text-foreground outline-none placeholder:text-muted-foreground"
          />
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
    </div>
  )
}
