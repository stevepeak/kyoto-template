'use client'

import { type ReactElement, useState } from 'react'

import { ArtistAvatar } from '@/components/songbook/artist-avatar'

import { ArtistProfileDialog } from './artist-profile-dialog'
import type { PublicArtist } from './public-event'

type PublicEventArtistsProps = {
  readonly artists: readonly PublicArtist[]
}

/** Who's playing, in billing order; each opens their profile. */
export function PublicEventArtists({
  artists,
}: PublicEventArtistsProps): ReactElement | null {
  const [open, setOpen] = useState<PublicArtist | null>(null)
  if (artists.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
        Featuring
      </h2>
      <ul className="flex flex-wrap gap-2">
        {artists.map((artist) => (
          <li key={artist.id}>
            <button
              type="button"
              onClick={() => setOpen(artist)}
              className="inline-flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-sm font-medium hover:bg-muted"
            >
              <ArtistAvatar
                name={artist.name}
                photoUrl={artist.photoUrl}
                size="md"
              />
              {artist.name}
            </button>
          </li>
        ))}
      </ul>
      {open ? (
        <ArtistProfileDialog artist={open} onClose={() => setOpen(null)} />
      ) : null}
    </section>
  )
}
