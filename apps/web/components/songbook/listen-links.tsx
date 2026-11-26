'use client'

import type { ComponentType, SVGProps } from 'react'

import { SpotifyLogo, YouTubeLogo } from '@/components/settings/brand-logos'
import { inputClass } from '@/components/settings/styles'

export type ListenLinksValues = {
  youtubeUrl: string | null
  spotifyUrl: string | null
}

interface ListenLinksProps {
  values: ListenLinksValues
  onChange: (patch: Partial<ListenLinksValues>) => void
}

const LINKS: {
  field: keyof ListenLinksValues
  label: string
  placeholder: string
  Logo: ComponentType<SVGProps<SVGSVGElement>>
  color: string
}[] = [
  {
    field: 'youtubeUrl',
    label: 'YouTube link',
    placeholder: 'https://youtube.com/watch?v=…',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
  },
  {
    field: 'spotifyUrl',
    label: 'Spotify link',
    placeholder: 'https://open.spotify.com/track/…',
    Logo: SpotifyLogo,
    color: 'text-[#1DB954]',
  },
]

/** Where to hear the song: a YouTube and a Spotify URL. */
export function ListenLinks({ values, onChange }: ListenLinksProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {LINKS.map(({ field, label, placeholder, Logo, color }) => (
        <label key={field} className="relative block">
          <span className="sr-only">{label}</span>
          <Logo
            className={`pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 ${color}`}
          />
          <input
            type="url"
            inputMode="url"
            placeholder={placeholder}
            value={values[field] ?? ''}
            onChange={(e) => onChange({ [field]: e.target.value || null })}
            className={`${inputClass} pl-9`}
          />
        </label>
      ))}
    </div>
  )
}
