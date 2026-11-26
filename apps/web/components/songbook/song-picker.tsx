'use client'

import { Command } from 'cmdk'
import { Plus, Search } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'

type PickerSong = {
  readonly id: string
  readonly title: string
  readonly artist: string | null
}

type SongPickerProps = {
  /** Songs that can still be added. */
  readonly songs: readonly PickerSong[]
  readonly onPick: (args: { songId: string }) => void
  readonly className?: string
}

/**
 * A search box that opens a filtered list of songs (title or artist). Pick one
 * with a click or Enter; the box clears and stays focused to add the next.
 */
export function SongPicker({
  songs,
  onPick,
  className = '',
}: SongPickerProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const isEmpty = songs.length === 0

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [isOpen])

  return (
    <div ref={ref} className={`relative ${className}`}>
      <Command
        loop
        onKeyDown={(e) => {
          if (e.key === 'Escape') setIsOpen(false)
        }}
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Command.Input
            value={query}
            onValueChange={(next) => {
              setQuery(next)
              setIsOpen(true)
            }}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            disabled={isEmpty}
            placeholder={isEmpty ? 'Every song is chosen' : 'Add a song…'}
            aria-label="Add a song"
            className="w-full rounded-full border border-input bg-background py-1.5 pr-3 pl-9 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:bg-primary/5 disabled:opacity-50"
          />
        </div>

        {isOpen && !isEmpty ? (
          <Command.List className="absolute top-full right-0 left-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
            <Command.Empty className="px-3 py-4 text-center text-sm text-muted-foreground">
              No songs match “{query}”
            </Command.Empty>
            {songs.map((song) => (
              <Command.Item
                key={song.id}
                value={song.id}
                keywords={[song.title, song.artist ?? '']}
                onSelect={() => {
                  onPick({ songId: song.id })
                  setQuery('')
                }}
                className="group flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-foreground">{song.title}</span>
                  {song.artist ? (
                    <span className="ml-2 text-muted-foreground">
                      {song.artist}
                    </span>
                  ) : null}
                </span>
                <Plus
                  className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 group-data-[selected=true]:opacity-100"
                  aria-hidden="true"
                />
              </Command.Item>
            ))}
          </Command.List>
        ) : null}
      </Command>
    </div>
  )
}
