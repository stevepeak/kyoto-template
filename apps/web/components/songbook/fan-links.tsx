'use client'

import { Globe } from 'lucide-react'
import type { ReactElement } from 'react'

import { FacebookLogo, InstagramLogo } from '@/components/settings/brand-logos'

import type { FanLinkValues } from './fan-fields'
import { type LinkSpec, LinkPills } from './link-pills'

const LINKS: LinkSpec<keyof FanLinkValues>[] = [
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
    field: 'linkUrl',
    titleField: 'linkTitle',
    name: 'Link',
    placeholder: 'https://…',
    Logo: Globe,
    color: 'text-muted-foreground',
  },
]

type FanLinksProps = {
  readonly values: FanLinkValues
  readonly onChange: (patch: Partial<FanLinkValues>) => void
}

/** A fan's Instagram, Facebook and one custom link, as pills. */
export function FanLinks({ values, onChange }: FanLinksProps): ReactElement {
  return (
    <div className="flex min-w-24 flex-wrap items-center gap-1">
      <LinkPills
        specs={LINKS}
        values={values}
        onChange={(patch) => onChange(patch)}
      />
    </div>
  )
}
