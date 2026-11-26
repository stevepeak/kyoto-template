import type { ReactElement } from 'react'

import { UNDO_HISTORY_ATTR } from './use-undo-history'

type EventSongNoteProps = {
  readonly songTitle: string
  readonly note: string
  readonly onChange: (note: string) => void
}

/** A borderless note under a song in an event; its typing is in the page's
 * undo history. */
export function EventSongNote({
  songTitle,
  note,
  onChange,
}: EventSongNoteProps): ReactElement {
  return (
    <textarea
      value={note}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        // Enter or Escape is done; Shift+Enter adds a line.
        if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
      {...{ [UNDO_HISTORY_ATTR]: '' }}
      rows={1}
      maxLength={1000}
      placeholder="Add a note…"
      aria-label={`Note for ${songTitle}`}
      className="-mx-1.5 mt-0.5 block field-sizing-content w-full resize-none rounded-md bg-transparent px-1.5 py-0.5 text-sm text-muted-foreground outline-none placeholder:text-muted-foreground/50 hover:bg-muted/60 focus:bg-muted focus:text-foreground"
    />
  )
}
