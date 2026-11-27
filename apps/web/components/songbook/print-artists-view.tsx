'use client'

import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import type { ReactElement } from 'react'
import { z } from 'zod'

import { type PrintedArtist, PrintedArtists } from './printed-artists'

const url = z.string().nullable()
const artistsSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    photoUrl: url,
    instagramUrl: url,
    facebookUrl: url,
    youtubeUrl: url,
    spotifyUrl: url,
    websiteUrl: url,
  }) satisfies z.ZodType<PrintedArtist>,
)

/** Who's playing, with avatars and logos: moved or deleted as one piece. */
export function PrintArtistsView({ node }: ReactNodeViewProps): ReactElement {
  const artists = artistsSchema.catch([]).parse(node.attrs.artists)
  return (
    <NodeViewWrapper contentEditable={false} className="not-prose">
      <PrintedArtists
        artists={artists}
        isPhotoShown={node.attrs.isPhotoShown === true}
        isLinkShown={node.attrs.isLinkShown === true}
      />
    </NodeViewWrapper>
  )
}
