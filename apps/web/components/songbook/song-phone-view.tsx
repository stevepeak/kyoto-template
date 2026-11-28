'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

import { PrevNextSongs } from './prev-next-songs'
import { SongReader, type SongReaderSong } from './song-reader'
import { useSongNeighbors } from './use-song-neighbors'

type SongPhoneViewProps = {
  readonly songId: string
  readonly song: SongReaderSong
}

/**
 * The song page on a phone: read and play it, no editing. Opened from an
 * event (`?event=<id>`), it steps through that event's set list; otherwise
 * through the song list as last filtered.
 */
export function SongPhoneView({
  songId,
  song,
}: SongPhoneViewProps): ReactElement {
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
      <nav className="sticky top-0 z-10 -mx-4 -mt-6 flex items-center gap-2 border-b border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6 text-sm text-muted-foreground">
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
        {isInEvent ? (
          <span className="ml-auto shrink-0 tabular-nums">
            {at + 1} of {setList.length}
          </span>
        ) : null}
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
