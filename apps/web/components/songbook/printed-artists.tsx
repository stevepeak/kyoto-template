import { Globe } from 'lucide-react'
import type { ComponentType, ReactElement, SVGProps } from 'react'

import {
  FacebookLogo,
  InstagramLogo,
  SpotifyLogo,
  YouTubeLogo,
} from '@/components/settings/brand-logos'

import { initials } from './artist-avatar'

export type PrintedArtist = {
  id: string
  name: string
  photoUrl: string | null
  instagramUrl: string | null
  facebookUrl: string | null
  youtubeUrl: string | null
  spotifyUrl: string | null
  websiteUrl: string | null
}

type LinkField = Exclude<keyof PrintedArtist, 'id' | 'name' | 'photoUrl'>

/** The order a link is picked in when an artist has several. `hasHandle`
 * links print as `@handle` beside the logo rather than as a URL, or as
 * `label` when the URL holds no handle (e.g. a Facebook share link). */
const LINK_ORDER: {
  field: LinkField
  Logo: ComponentType<SVGProps<SVGSVGElement>>
  hasHandle: boolean
  label: string
  /** The brand's colour, fixed for paper. */
  color: string
}[] = [
  {
    field: 'instagramUrl',
    label: 'Instagram',
    Logo: InstagramLogo,
    hasHandle: true,
    color: 'text-[#E4405F]',
  },
  {
    field: 'facebookUrl',
    label: 'Facebook',
    Logo: FacebookLogo,
    hasHandle: true,
    color: 'text-[#0866FF]',
  },
  {
    field: 'youtubeUrl',
    label: 'YouTube',
    Logo: YouTubeLogo,
    hasHandle: true,
    color: 'text-[#FF0000]',
  },
  {
    field: 'spotifyUrl',
    label: 'Spotify',
    Logo: SpotifyLogo,
    hasHandle: false,
    color: 'text-[#1DB954]',
  },
  {
    field: 'websiteUrl',
    label: 'Website',
    Logo: Globe,
    hasHandle: false,
    color: 'text-[#555]',
  },
]

/** First path segments that are routes, not handles — e.g. Facebook's
 * `facebook.com/share/1GEeKwV7qh` (an opaque short link) or YouTube's
 * `youtube.com/channel/UC…`. */
const NOT_HANDLES = new Set([
  'share',
  'people',
  'groups',
  'pages',
  'p',
  'channel',
  'c',
  'user',
  'watch',
])

/** `instagram.com/ravi/` → `@ravi`; `null` when the path isn't a handle,
 * e.g. `facebook.com/profile.php?id=…` or `facebook.com/share/…`. */
function handleOf(args: { shortUrl: string }): string | null {
  const segment = args.shortUrl.split(/[/?#]/)[1]?.replace(/^@/, '')
  if (
    !segment ||
    !/^[\w.-]+$/.test(segment) ||
    segment.endsWith('.php') ||
    NOT_HANDLES.has(segment.toLowerCase())
  ) {
    return null
  }
  return `@${segment}`
}

/** An artist's one printed link — the first they have, in `LINK_ORDER` —
 * shortened for paper: `@ravi` for socials, else e.g. `ravi.com`. */
export function artistLink(args: { artist: PrintedArtist }): {
  text: string
  Logo: ComponentType<SVGProps<SVGSVGElement>>
  color: string
} | null {
  for (const { field, Logo, hasHandle, label, color } of LINK_ORDER) {
    const url = args.artist[field]?.trim()
    if (url) {
      const shortUrl = url
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .replace(/\/+$/, '')
      if (!hasHandle) {
        return { text: shortUrl, Logo, color }
      }
      return { text: handleOf({ shortUrl }) ?? label, Logo, color }
    }
  }
  return null
}

interface PrintedArtistsProps {
  artists: PrintedArtist[]
  isPhotoShown: boolean
  isLinkShown: boolean
}

/** Who's playing, for the lyric sheet's heading. Colours are fixed for paper. */
export function PrintedArtists({
  artists,
  isPhotoShown,
  isLinkShown,
}: PrintedArtistsProps): ReactElement {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      {artists.map((artist) => {
        const link = isLinkShown ? artistLink({ artist }) : null
        return (
          <li key={artist.id} className="flex items-center gap-2">
            {isPhotoShown ? (
              artist.photoUrl ? (
                <img
                  src={artist.photoUrl}
                  alt=""
                  className="h-9 w-9 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#eee] text-xs font-medium text-[#555]"
                >
                  {initials(artist.name) || '?'}
                </span>
              )
            ) : null}
            <div className="min-w-0">
              <p className="text-sm font-semibold">{artist.name}</p>
              {link ? (
                <p className="flex items-center gap-1 text-xs text-[#555]">
                  <link.Logo
                    className={`h-3.5 w-3.5 shrink-0 ${link.color}`}
                    aria-hidden="true"
                  />
                  {link.text}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
