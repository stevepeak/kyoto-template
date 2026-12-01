'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

import { PrevNextSongs } from './prev-next-songs'
import { type SongMode, SongModeButton } from './song-mode-button'
import { SongReader, type SongReaderSong } from './song-reader'
import { useSongNeighbors } from './use-song-neighbors'

type SongReadViewProps = {
  readonly songId: string
  readonly song: SongReaderSong
  readonly onModeChange: (mode: SongMode) => void
}

/**
 * The song page read-only (a phone's default): read and play it; Edit
 * switches to the form. Opened from an
 * event (`?event=<id>`), it steps through that event's set list; otherwise
 * through the song list as last filtered.
 */
export function SongReadView({
  songId,
  song,
  onModeChange,
}: SongReadViewProps): ReactElement {
  const eventId = useSearchParams().get('event')
  const event = trpc.events.get.useQuery(
    { id: eventId ?? '' },
    { enabled: eventId !== null, retry: false },
  )
  const setList = event.data?.songs ?? []
  const at = setList.findIndex((s) => s.id === songId)
  const isInEvent = event.data !== undefined && at !== -1
  const songbook = useSongNeighbors({ songId, isEnabled: !isInEvent })
  const sibling = (index: number) => {
    const found = setList[index]
    return found ? { id: found.id, title: found.title } : null
  }

  return (
    <article className="flex flex-col gap-6 pb-16">
      {/* Cancels `main`'s padding so the bar spans the screen. */}
      <nav className="sticky top-0 z-10 -mx-4 -mt-6 flex items-center gap-2 border-b border-border bg-background px-4 py-3 text-sm sm:-mx-6 sm:px-6 md:-mx-8 md:-mt-10 md:px-8 text-muted-foreground">
        <Link
          href={isInEvent ? `/events/${eventId}` : '/songs'}
          className="inline-flex min-w-0 items-center gap-1.5 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isInEvent
              ? `${event.data.icon ? `${event.data.icon} ` : ''}${event.data.name}`
              : 'Songs'}
          </span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          {isInEvent ? (
            <span className="tabular-nums">
              {at + 1} of {setList.length}
            </span>
          ) : null}
          <SongModeButton mode="read" onModeChange={onModeChange} />
        </div>
      </nav>

      <SongReader key={songId} song={song} />

      {/* While an event's set list loads, show neither. */}
      {event.isLoading ? null : (
        <PrevNextSongs
          previous={isInEvent ? sibling(at - 1) : songbook.prev}
          next={isInEvent ? sibling(at + 1) : songbook.next}
          href={(id) => {
            return isInEvent ? `/songs/${id}?event=${eventId}` : `/songs/${id}`
          }}
        />
      )}
    </article>
  )
}
