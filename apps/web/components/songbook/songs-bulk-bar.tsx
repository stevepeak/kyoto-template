'use client'

import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { BulkEventMenu } from './bulk-event-menu'
import { BulkTagMenu } from './bulk-tag-menu'

type SongsBulkBarProps = {
  readonly songs: readonly { readonly id: string; readonly tags: string[] }[]
  readonly onClear: () => void
}

/** Floats at the bottom of the song list while songs are selected: add them
 * to an event, or change their tags. */
export function SongsBulkBar({ songs, onClear }: SongsBulkBarProps): ReactNode {
  return (
    <div className="sticky bottom-4 z-20 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-full border border-border bg-card px-2 py-1.5 shadow-lg">
      <button
        type="button"
        onClick={onClear}
        title="Clear selection"
        aria-label="Clear selection"
        className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <span className="pr-1 text-sm text-foreground tabular-nums">
        {songs.length} selected
      </span>
      <BulkEventMenu songIds={songs.map((song) => song.id)} />
      <BulkTagMenu songs={songs} />
    </div>
  )
}
