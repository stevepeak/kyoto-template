import { Globe } from 'lucide-react'
import type { ReactElement } from 'react'

import {
  FacebookLogo,
  InstagramLogo,
  SpotifyLogo,
  YouTubeLogo,
} from '@/components/settings/brand-logos'

import { type LinkSpec, LinkPills } from './link-pills'

type ArtistLinksValues = {
  instagramUrl: string | null
  facebookUrl: string | null
  youtubeUrl: string | null
  spotifyUrl: string | null
  websiteUrl: string | null
}

/** Also the public page's read-only pills. */
export const ARTIST_LINKS: LinkSpec<keyof ArtistLinksValues>[] = [
  {
    field: 'instagramUrl',
    name: 'Instagram',
    placeholder: 'https://instagram.com/…',
    Logo: InstagramLogo,
    color: 'text-[#E4405F]',
  },
  {
    field: 'facebookUrl',
    name: 'Facebook',
    placeholder: 'https://facebook.com/…',
    Logo: FacebookLogo,
    color: 'text-[#0866FF]',
  },
  {
    field: 'youtubeUrl',
    name: 'YouTube',
    placeholder: 'https://youtube.com/@…',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
  },
  {
    field: 'spotifyUrl',
    name: 'Spotify',
    placeholder: 'https://open.spotify.com/artist/…',
    Logo: SpotifyLogo,
    color: 'text-[#1DB954]',
  },
  {
    field: 'websiteUrl',
    name: 'Website',
    placeholder: 'https://…',
    Logo: Globe,
    color: 'text-muted-foreground',
  },
]

type ArtistLinksProps = {
  readonly values: ArtistLinksValues
  readonly onChange: (patch: Partial<ArtistLinksValues>) => void
}

/** An artist's social media and website, as pills. */
export function ArtistLinks({
  values,
  onChange,
}: ArtistLinksProps): ReactElement {
  return (
    <LinkPills
      specs={ARTIST_LINKS}
      values={values}
      onChange={(patch) => onChange(patch)}
    />
  )
}
