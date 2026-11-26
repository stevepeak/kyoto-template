'use client'

import { SpotifyLogo, YouTubeLogo } from '@/components/settings/brand-logos'
import { spotifyEmbedUrl, youtubeEmbedUrl } from '@/lib/songbook/embed'

import { type LinkSpec, LinkPills } from './link-pills'

type ListenLinksValues = {
  youtubeUrl: string | null
  spotifyUrl: string | null
}

export type LinkField = keyof ListenLinksValues

interface ListenLinksProps {
  values: ListenLinksValues
  /** `label` names the edit in the song's change list. */
  onChange: (patch: Partial<ListenLinksValues>, label: string) => void
  /** The link playing in the `ListenPlayer`, if any. */
  playing: LinkField | null
  onPlayingChange: (playing: LinkField | null) => void
}

type ListenLinkSpec = LinkSpec<LinkField> & {
  /** Player height — Spotify's compact track player is 152px. */
  height: string
}

const LINKS: ListenLinkSpec[] = [
  {
    field: 'youtubeUrl',
    name: 'YouTube',
    placeholder: 'https://youtube.com/watch?v=…',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
    embedUrl: youtubeEmbedUrl,
    height: 'aspect-video',
  },
  {
    field: 'spotifyUrl',
    name: 'Spotify',
    placeholder: 'https://open.spotify.com/track/…',
    Logo: SpotifyLogo,
    color: 'text-[#1DB954]',
    embedUrl: spotifyEmbedUrl,
    height: 'h-[152px]',
  },
]

/**
 * Where to hear the song. Set links show as pills — click plays the song in
 * an embedded player, ⌘/Ctrl-click edits the link; a ghost link icon opens a
 * menu of the link types not added yet.
 */
export function ListenLinks({
  values,
  onChange,
  playing,
  onPlayingChange,
}: ListenLinksProps) {
  return (
    <LinkPills
      specs={LINKS}
      values={values}
      onChange={onChange}
      playing={playing}
      onPlayingChange={onPlayingChange}
    />
  )
}

/** The embedded player for the link picked in `ListenLinks`. */
export function ListenPlayer({
  values,
  playing,
}: {
  values: ListenLinksValues
  playing: LinkField | null
}) {
  const spec = LINKS.find(({ field }) => field === playing)
  const url = spec ? values[spec.field] : null
  const src = spec && url ? (spec.embedUrl?.({ url }) ?? null) : null
  if (!spec || !src) return null

  return (
    <iframe
      key={src}
      src={src}
      title={`${spec.name} player`}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      loading="lazy"
      className={`w-full max-w-xl rounded-lg border-0 ${spec.height}`}
    />
  )
}
