import { loadGoogleFont } from './google-fonts'

/** A font in the brand kit: its Google Fonts family and stylesheet. */
type KitFont = { kind: 'font'; name: string; url: string }

export function isKitFont<T extends { kind: string }>(
  asset: T,
): asset is T & { kind: 'font' } {
  return asset.kind === 'font'
}

/**
 * Loads the kit's fonts into the page. One that fails is skipped; text set
 * in it falls back.
 */
export async function loadKitFonts(fonts: readonly KitFont[]): Promise<void> {
  await Promise.all(
    fonts.map((font) => loadGoogleFont({ family: font.name, url: font.url })),
  )
}
