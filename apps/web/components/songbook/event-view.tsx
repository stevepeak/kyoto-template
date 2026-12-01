'use client'

import type { ReactElement } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'
import { useIsPhone } from '@/lib/use-is-phone'

import { EventEditor } from './event-editor'
import { EventPhoneView } from './event-phone-view'

type EventViewProps = {
  readonly eventId: string
}

/** Loads one event and the songbook, then opens the event's editor — or,
 * on a phone, its set list to play from. */
export function EventView({ eventId }: EventViewProps): ReactElement {
  const isPhone = useIsPhone()
  const event = trpc.events.get.useQuery({ id: eventId }, { retry: false })
  // Only the editor picks from the songbook and artists.
  const library = trpc.songs.list.useQuery(undefined, { enabled: !isPhone })
  const artistLibrary = trpc.artists.list.useQuery(undefined, {
    enabled: !isPhone,
  })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  if (isPhone) return <EventPhoneView event={event.data} />
  const { songs, artists, ...fields } = event.data

  return (
    <EventEditor
      // The editor keeps its own copy from here; saves don't reset it.
      key={eventId}
      eventId={eventId}
      initialCoverUrl={fields.coverUrl}
      initialAssetImages={fields.assetImages}
      initial={{
        name: fields.name,
        icon: fields.icon,
        coverPosition: fields.coverPosition,
        assetCrops: fields.assetCrops,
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
