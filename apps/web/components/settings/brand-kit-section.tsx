'use client'

import { Palette } from 'lucide-react'
import type { ReactElement } from 'react'

import { useBand } from '@/components/band/use-band'
import { AddGoogleFont } from '@/components/brand/add-google-font'
import { BrandColors } from '@/components/brand/brand-colors'
import { BrandFontRow } from '@/components/brand/brand-font-row'
import { BrandImageTile } from '@/components/brand/brand-image-tile'
import { BrandKitPart } from '@/components/brand/brand-kit-part'
import { BrandStyleGuide } from '@/components/brand/brand-style-guide'
import { UploadButton } from '@/components/brand/upload-button'
import { LoadingState } from '@/components/states'
import { isKitFont } from '@/lib/brand/fonts'
import { trpc } from '@/lib/trpc'

import { SectionCard } from './section-card'

const emptyClass = 'text-sm text-gray-400'

/**
 * The band's brand kit: style guide, fonts, logos, design elements and
 * colours — what AI assistants make its flyers and posts from, via the MCP.
 */
export function BrandKitSection(): ReactElement {
  const kit = trpc.brand.get.useQuery()
  const bandName = useBand()?.name ?? 'Kirtan under the stars'
  const assets = kit.data?.assets ?? []
  const fonts = assets.filter(isKitFont)
  const logos = assets.filter((a) => a.kind === 'logo')
  const elements = assets.filter((a) => a.kind === 'element')

  return (
    <SectionCard
      title="Brand kit"
      description="Your style guide, fonts, logos, artwork and colours. AI assistants connected to the app use these to make your flyers and posts, so they all look like you."
      icon={Palette}
    >
      {kit.data ? (
        <div className="space-y-8">
          <BrandKitPart
            title="Style guide"
            hint="How your flyers should look and sound: your looks, voice, what every flyer includes, and what to avoid."
          >
            <BrandStyleGuide
              key={kit.data.guide ?? ''}
              guide={kit.data.guide}
            />
          </BrandKitPart>

          <BrandKitPart
            title="Fonts"
            hint="Add any Google Font by name or link — browse them at fonts.google.com."
          >
            {fonts.length > 0 ? (
              <ul className="divide-y divide-gray-100">
                {fonts.map((font) => (
                  <BrandFontRow key={font.id} font={font} sample={bandName} />
                ))}
              </ul>
            ) : (
              <p className={emptyClass}>No fonts yet.</p>
            )}
            <AddGoogleFont />
          </BrandKitPart>

          <BrandKitPart
            title="Logos"
            hint="PNG with a transparent background works best on any flyer."
            action={<UploadButton kind="logo" label="Upload logos" />}
          >
            {logos.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {logos.map((logo) => (
                  <BrandImageTile key={logo.id} image={logo} />
                ))}
              </ul>
            ) : (
              <p className={emptyClass}>No logos yet.</p>
            )}
          </BrandKitPart>

          <BrandKitPart
            title="Design elements"
            hint="Ornaments, borders, textures, hand-drawn marks — transparent PNGs layer best."
            action={<UploadButton kind="element" label="Upload elements" />}
          >
            {elements.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {elements.map((element) => (
                  <BrandImageTile key={element.id} image={element} />
                ))}
              </ul>
            ) : (
              <p className={emptyClass}>No design elements yet.</p>
            )}
          </BrandKitPart>

          <BrandKitPart title="Colours" hint="Your palette, by hex code.">
            <BrandColors colors={kit.data.colors} />
          </BrandKitPart>
        </div>
      ) : (
        <LoadingState variant="block" />
      )}
    </SectionCard>
  )
}
