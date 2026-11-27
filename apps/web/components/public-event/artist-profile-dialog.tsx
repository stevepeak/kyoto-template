'use client'

import { X } from 'lucide-react'
import { type ReactElement, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { ArtistAvatar } from '@/components/songbook/artist-avatar'
import { ARTIST_LINKS } from '@/components/songbook/artist-links'

import type { PublicArtist } from './public-event'
import { StaticLinkPills } from './static-link-pills'

type ArtistProfileDialogProps = {
  readonly artist: PublicArtist
  readonly onClose: () => void
}

/** An artist's public profile: photo, bio and links — never their contacts. */
export function ArtistProfileDialog({
  artist,
  onClose,
}: ArtistProfileDialogProps): ReactElement {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={artist.name}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      className="m-auto w-full max-w-lg rounded-xl border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/40"
    >
      <div className="flex flex-col items-center gap-4 p-6 text-center">
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close"
          className="self-end rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <ArtistAvatar name={artist.name} photoUrl={artist.photoUrl} size="lg" />
        <h2 className="text-xl font-semibold">{artist.name}</h2>
        <StaticLinkPills specs={ARTIST_LINKS} values={artist} />
        {artist.bio ? (
          <div className="max-h-[50vh] w-full overflow-auto text-left">
            <MarkdownEditor key={artist.bio} value={artist.bio} readOnly />
          </div>
        ) : null}
      </div>
    </dialog>,
    document.body,
  )
}
