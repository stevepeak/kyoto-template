import { Globe, MapPin } from 'lucide-react'
import type { ReactElement } from 'react'

import { VenmoLogo, YouTubeLogo } from '@/components/settings/brand-logos'

import { type LinkSpec, LinkPills } from './link-pills'

type EventLinksValues = {
  mapsUrl: string | null
  mapsTitle: string | null
  youtubeUrl: string | null
  youtubeTitle: string | null
  venmoUrl: string | null
  venmoTitle: string | null
  link: string | null
  linkTitle: string | null
}

/** Also the public page's read-only pills. */
export const EVENT_LINKS: LinkSpec<keyof EventLinksValues>[] = [
  {
    field: 'mapsUrl',
    titleField: 'mapsTitle',
    name: 'Google Maps',
    placeholder: 'https://maps.app.goo.gl/…',
    Logo: MapPin,
    color: 'text-[#EA4335]',
  },
  {
    field: 'youtubeUrl',
    titleField: 'youtubeTitle',
    name: 'YouTube',
    placeholder: 'https://youtube.com/watch?v=…',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
  },
  {
    field: 'venmoUrl',
    titleField: 'venmoTitle',
    name: 'Venmo',
    placeholder: 'https://venmo.com/u/…',
    Logo: VenmoLogo,
    color: 'text-[#008CFF]',
  },
  {
    field: 'link',
    titleField: 'linkTitle',
    name: 'Link',
    placeholder: 'https://…',
    Logo: Globe,
    color: 'text-muted-foreground',
  },
]

type EventLinksProps = {
  readonly values: EventLinksValues
  /** `label` names the edit in the page's change list. */
  readonly onChange: (patch: Partial<EventLinksValues>, label: string) => void
}

/**
 * Directions, a recording or livestream, a Venmo for donations and a custom
 * link for an event — each with an optional title.
 */
export function EventLinks({
  values,
  onChange,
}: EventLinksProps): ReactElement {
  return <LinkPills specs={EVENT_LINKS} values={values} onChange={onChange} />
}
