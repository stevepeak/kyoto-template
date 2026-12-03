'use client'

import { useEffect } from 'react'

import { isKitFont, loadKitFonts } from '@/lib/brand/fonts'
import { trpc } from '@/lib/trpc'

/** Offered beside the kit's fonts, so there's a choice before it has any. */
const SYSTEM_OPTIONS = [
  { name: 'Serif', value: 'Georgia' },
  { name: 'Sans serif', value: 'Helvetica' },
] as const

/**
 * The brand kit's Google Fonts (loaded into the page) and a couple of system
 * fonts, as `{ name, value }` options for a font picker; `value` is the CSS
 * family.
 */
export function useKitFontOptions(): ReadonlyArray<{
  name: string
  value: string
}> {
  const kit = trpc.brand.get.useQuery()
  const fonts = (kit.data?.assets ?? []).filter(isKitFont)

  useEffect(() => {
    if (kit.data) void loadKitFonts(kit.data.assets.filter(isKitFont))
  }, [kit.data])

  return [
    ...fonts.map((font) => ({ name: font.name, value: font.name })),
    ...SYSTEM_OPTIONS,
  ]
}
