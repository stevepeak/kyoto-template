'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'

import { PrevNextSongs } from '@/components/songbook/prev-next-songs'
import { SongReader } from '@/components/songbook/song-reader'

import type { PublicSong } from './public-event'

type PublicSongPageProps = {
  readonly song: PublicSong
  /** What the band site's links start with (see `bandSiteBase`). */
  readonly basePath: string
}

/** A song from an event's public song list, read-only but playable, with
 * the way back to the event and on to the songs either side of it. */
export function PublicSongPage({
  song,
  basePath,
}: PublicSongPageProps): ReactElement {
  const eventHref = `${basePath}/e/${song.event.id}`

  return (
    <article className="flex flex-col gap-6">
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link
          href={eventHref}
          className="inline-flex min-w-0 items-center gap-1.5 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {song.event.icon ? `${song.event.icon} ` : ''}
            {song.event.name}
          </span>
        </Link>
        <span className="ml-auto shrink-0 tabular-nums">
          Song {song.position} of {song.songCount}
        </span>
      </nav>

      {/* Keyed so the next song starts fresh: its own capo, tempo, view. */}
      <SongReader key={song.id} song={song} />

      <PrevNextSongs
        previous={song.previous}
        next={song.next}
        href={(songId) => `${eventHref}/songs/${songId}`}
      />
    </article>
  )
}
