// TODO: product name, legal entity and domain — used by the consent screen,
// legal pages and email templates.
export const PRODUCT_NAME = 'ShrutiBook'

// TODO: one line on what the product does — search results, link previews.
export const PRODUCT_DESCRIPTION =
  'Songbook for learning, growing and performing'

// TODO: the product's X (Twitter) handle, e.g. '@acme' — credited on link
// previews (`twitter:site`) and in "Share on X" posts. null leaves it off.
export const X_HANDLE: string | null = null

/** "Temple Night" — for places CSS tokens can't reach (OG images). */
export const BRAND_COLORS = {
  night: '#15172E',
  ivory: '#F4ECDD',
  gold: '#F0B54A',
  dim: '#4A4D6E',
  muted: '#A9A3B8',
} as const

/**
 * The mark: the octave's 22 shrutis as ticks, the 7 svaras standing tall.
 * `true` = a svara.
 */
const SVARA_POSITIONS = [0, 4, 7, 9, 13, 17, 20]
export const SHRUTI_TICKS: readonly boolean[] = Array.from(
  { length: 22 },
  (_, i) => SVARA_POSITIONS.includes(i),
)
