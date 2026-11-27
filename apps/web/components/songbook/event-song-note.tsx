'use client'

import { type ReactElement, useState } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'

type EventSongNoteProps = {
  readonly songTitle: string
  /** Markdown. */
  readonly note: string
  readonly onChange: (note: string) => void
}

/** A borderless rich-text note under a song in an event (select text for the
 * format menu). Escape is done. */
export function EventSongNote({
  songTitle,
  note,
  onChange,
}: EventSongNoteProps): ReactElement {
  // The editor reads its value once. When the note changes from outside —
  // the page's undo or redo — remount it with the new text.
  const [emitted, setEmitted] = useState(note)
  const [version, setVersion] = useState(0)
  if (note !== emitted) {
    setEmitted(note)
    setVersion(version + 1)
  }

  return (
    <div
      className="mt-0.5"
      onKeyDown={(e) => {
        if (
          e.key === 'Escape' &&
          document.activeElement instanceof HTMLElement
        ) {
          document.activeElement.blur()
        }
      }}
    >
      <MarkdownEditor
        key={version}
        variant="inline"
        label={`Note for ${songTitle}`}
        placeholder="Add a note…"
        value={note}
        onChange={(markdown) => {
          setEmitted(markdown)
          onChange(markdown)
        }}
      />
    </div>
  )
}
