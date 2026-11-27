'use client'

import type { ReactElement } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { ArtistEditor } from './artist-editor'

type ArtistViewProps = {
  readonly artistId: string
}

/** Loads one artist, then opens their editor. */
export function ArtistView({ artistId }: ArtistViewProps): ReactElement {
  const artist = trpc.artists.get.useQuery({ id: artistId }, { retry: false })

  if (artist.isLoading) return <LoadingState variant="block" />
  if (!artist.data) return <EmptyState title="Artist not found" />
  const { id, photoUrl, events, ...fields } = artist.data

  return (
    <ArtistEditor
      // The editor keeps its own copy from here; saves don't reset it.
      key={id}
      artistId={id}
      initial={fields}
      initialPhotoUrl={photoUrl}
      events={events}
    />
  )
}
