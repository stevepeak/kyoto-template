import { ExternalLink, Pause, Play } from 'lucide-react'
import type { ReactElement } from 'react'

import { SpotifyLogo, YouTubeLogo } from '@/components/settings/brand-logos'
import type { LinkField } from '@/components/songbook/listen-links'
import { spotifyEmbedUrl, youtubeEmbedUrl } from '@/lib/songbook/embed'

import type { PublicSong } from './public-event'

const LISTEN = [
  {
    field: 'youtubeUrl',
    name: 'YouTube',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
    embedUrl: youtubeEmbedUrl,
  },
  {
    field: 'spotifyUrl',
    name: 'Spotify',
    Logo: SpotifyLogo,
    color: 'text-[#1DB954]',
    embedUrl: spotifyEmbedUrl,
  },
] as const

type ListenButtonsProps = {
  readonly song: Pick<PublicSong, 'youtubeUrl' | 'spotifyUrl'>
  readonly playing: LinkField | null
  readonly onPlayingChange: (playing: LinkField | null) => void
}

/** YouTube and Spotify: play in place when they can be embedded, else open. */
export function ListenButtons({
  song,
  playing,
  onPlayingChange,
}: ListenButtonsProps): ReactElement | null {
  const links = LISTEN.filter((link) => song[link.field])
  if (links.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(({ field, name, Logo, color, embedUrl }) => {
        const url = song[field] ?? ''
        const isPlaying = playing === field
        const pillClass =
          'inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-foreground hover:bg-muted/70'
        if (!embedUrl({ url })) {
          return (
            <a
              key={field}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className={pillClass}
            >
              <Logo className={`h-4 w-4 ${color}`} aria-hidden="true" />
              {name}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )
        }
        return (
          <button
            key={field}
            type="button"
            aria-pressed={isPlaying}
            onClick={() => onPlayingChange(isPlaying ? null : field)}
            className={pillClass}
          >
            <Logo className={`h-4 w-4 ${color}`} aria-hidden="true" />
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isPlaying ? `Stop ${name}` : `Play on ${name}`}
          </button>
        )
      })}
    </div>
  )
}
