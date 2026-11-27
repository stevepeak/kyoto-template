'use client'

import { Command } from 'cmdk'
import { Check, Search, Users } from 'lucide-react'
import Link from 'next/link'
import { type ReactElement, useEffect, useRef, useState } from 'react'

import { ArtistAvatar } from './artist-avatar'

type ArtistInfo = {
  readonly id: string
  readonly name: string
  readonly photoUrl: string | null
}

type EventArtistsProps = {
  /** Chosen, in billing order. */
  readonly artistIds: readonly string[]
  /** Every artist that can be chosen, and those already chosen. */
  readonly library: readonly ArtistInfo[]
  /** `null` while the library loads. */
  readonly isLibraryEmpty: boolean | null
  readonly onAdd: (args: { artistId: string; name: string }) => void
  readonly onRemove: (args: { artistId: string; name: string }) => void
}

/** Who's playing the event, like tags: the chosen artists are one button that
 * opens a searchable list to check artists on or off. */
export function EventArtists({
  artistIds,
  library,
  isLibraryEmpty,
  onAdd,
  onRemove,
}: EventArtistsProps): ReactElement {
  const ref = useRef<HTMLElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [search, setSearch] = useState('')
  const byId = new Map(library.map((artist) => [artist.id, artist]))
  const chosen = new Set(artistIds)
  const nameOf = (id: string) => byId.get(id)?.name ?? 'Unknown artist'

  const toggle = (args: { artistId: string }) => {
    const name = nameOf(args.artistId)
    if (chosen.has(args.artistId)) onRemove({ artistId: args.artistId, name })
    else onAdd({ artistId: args.artistId, name })
  }

  const close = () => {
    setIsOpen(false)
    setSearch('')
  }

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  if (isLibraryEmpty && artistIds.length === 0) {
    return (
      <section aria-label="Artists" className="text-sm text-muted-foreground">
        <Link href="/artists" className="text-primary hover:underline">
          Add artists
        </Link>{' '}
        to book them for this event.
      </section>
    )
  }

  return (
    <section ref={ref} aria-label="Artists" className="relative">
      {/* The artists are one button: click anywhere on them to edit the list. */}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={
          artistIds.length > 0
            ? `Artists: ${artistIds.map(nameOf).join(', ')}`
            : 'Add artists'
        }
        title="Edit artists"
        onClick={() => (isOpen ? close() : setIsOpen(true))}
        className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-md p-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {artistIds.length === 0 && (
          <span className="flex items-center gap-1.5">
            <Users className="h-4 w-4" aria-hidden="true" />
            Add artists
          </span>
        )}
        {artistIds.map((artistId) => (
          <span
            key={artistId}
            className="inline-flex items-center gap-1.5 text-foreground"
          >
            <ArtistAvatar
              name={nameOf(artistId)}
              photoUrl={byId.get(artistId)?.photoUrl ?? null}
              size="sm"
            />
            {nameOf(artistId)}
          </span>
        ))}
      </button>

      {isOpen && (
        <Command
          label="Artists"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              close()
            }
          }}
          className="absolute top-full left-0 z-20 mt-1 w-64 overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <div className="flex items-center gap-2 border-b border-border px-2">
            <Search
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Command.Input
              autoFocus
              value={search}
              onValueChange={setSearch}
              placeholder="Search artists…"
              className="h-9 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-60 overflow-y-auto p-1">
            <Command.Empty className="px-2 py-4 text-center text-xs text-muted-foreground">
              {isLibraryEmpty === null ? 'Loading…' : 'No artists found'}
            </Command.Empty>
            {library.map((artist) => (
              <Command.Item
                key={artist.id}
                value={`${artist.name} ${artist.id}`}
                onSelect={() => toggle({ artistId: artist.id })}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
              >
                <Check
                  className={`h-4 w-4 shrink-0 ${chosen.has(artist.id) ? 'text-foreground' : 'invisible'}`}
                  aria-hidden="true"
                />
                <ArtistAvatar
                  name={artist.name}
                  photoUrl={artist.photoUrl}
                  size="sm"
                />
                <span className="truncate">{artist.name}</span>
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      )}
    </section>
  )
}
