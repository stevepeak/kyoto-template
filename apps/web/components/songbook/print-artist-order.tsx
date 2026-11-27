'use client'

import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactElement } from 'react'

const iconButtonClass =
  'rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent'

interface PrintArtistOrderProps {
  artists: ReadonlyArray<{ id: string; name: string }>
  /** Moves the artist at `index` one place up (`-1`) or down (`1`). */
  onMove: (args: { index: number; by: -1 | 1 }) => void
}

/** The order the artists print in, with buttons to move each one. */
export function PrintArtistOrder({
  artists,
  onMove,
}: PrintArtistOrderProps): ReactElement {
  return (
    <ol aria-label="Artist order" className="flex flex-col">
      {artists.map((artist, index) => (
        <li
          key={artist.id}
          className="flex items-center gap-1 rounded-md py-0.5 pl-6 text-sm"
        >
          <span className="min-w-0 flex-1 truncate">{artist.name}</span>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove({ index, by: -1 })}
            aria-label={`Move ${artist.name} up`}
            className={iconButtonClass}
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={index === artists.length - 1}
            onClick={() => onMove({ index, by: 1 })}
            aria-label={`Move ${artist.name} down`}
            className={iconButtonClass}
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ol>
  )
}
