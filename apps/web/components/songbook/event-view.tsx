'use client'

import type { ReactElement } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { EventEditor } from './event-editor'

type EventViewProps = {
  readonly eventId: string
}

/** Loads one event and the songbook, then opens the event's editor. */
export function EventView({ eventId }: EventViewProps): ReactElement {
  const event = trpc.events.get.useQuery({ id: eventId }, { retry: false })
  const library = trpc.songs.list.useQuery()
  const artistLibrary = trpc.artists.list.useQuery()

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { songs, artists, ...fields } = event.data

  return (
    <EventEditor
      // The editor keeps its own copy from here; saves don't reset it.
      key={eventId}
      eventId={eventId}
      initialCoverUrl={fields.coverUrl}
      initial={{
        name: fields.name,
        icon: fields.icon,
        description: fields.description,
        date: fields.date,
        time: fields.time,
        location: fields.location,
        mapsUrl: fields.mapsUrl,
        youtubeUrl: fields.youtubeUrl,
        venmoUrl: fields.venmoUrl,
        link: fields.link,
        linkTitle: fields.linkTitle,
        mapsTitle: fields.mapsTitle,
        youtubeTitle: fields.youtubeTitle,
        venmoTitle: fields.venmoTitle,
        isLive: fields.isLive,
        showSongs: fields.showSongs,
        isRsvpOpen: fields.isRsvpOpen,
        showRsvpCount: fields.showRsvpCount,
        shareTitle: fields.shareTitle,
        shareDescription: fields.shareDescription,
        shareImage: fields.shareImage,
        songs: songs.map((song) => ({
          songId: song.id,
          note: song.note ?? '',
        })),
        artistIds: artists.map((artist) => artist.id),
      }}
      // Chosen songs first, so their names show before the library loads;
      // deduped by id since saved songs are in the library too.
      library={[
        ...new Map(
          [...songs, ...(library.data ?? [])].map((song) => [song.id, song]),
        ).values(),
      ]}
      isLibraryEmpty={library.data ? library.data.length === 0 : null}
      artistLibrary={[
        ...new Map(
          [...artists, ...(artistLibrary.data ?? [])].map((artist) => [
            artist.id,
            artist,
          ]),
        ).values(),
      ]}
      isArtistLibraryEmpty={
        artistLibrary.data ? artistLibrary.data.length === 0 : null
      }
    />
  )
}
