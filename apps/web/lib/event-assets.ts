import type { AssetCrop, AssetCrops, EventAssetKind } from '@app/db'

/** One image made for an event: its size and where it's used. */
export type EventAsset = {
  readonly kind: EventAssetKind
  readonly label: string
  readonly width: number
  readonly height: number
  /** Where it shows up, e.g. "Facebook, iMessage, WhatsApp". */
  readonly usedIn: string
  /** Rendered at its size to download and post by hand. */
  readonly isDownloadable: boolean
}

/** The event's images besides its banner, in the order the Marketing tab lists them. */
export const EVENT_ASSETS: readonly EventAsset[] = [
  {
    kind: 'preview',
    label: 'Link preview',
    width: 1200,
    height: 630,
    usedIn: 'Shown when the link is shared: Facebook, iMessage, WhatsApp, X',
    isDownloadable: true,
  },
  {
    kind: 'square',
    label: 'Instagram post',
    width: 1080,
    height: 1080,
    usedIn: 'Download and post to Instagram or Facebook',
    isDownloadable: true,
  },
  {
    kind: 'story',
    label: 'Instagram story',
    width: 1080,
    height: 1920,
    usedIn: 'Download and post as an Instagram or Facebook story',
    isDownloadable: true,
  },
  {
    kind: 'print',
    label: 'Printed sheet header',
    // 7.5in × 1.75in at 200 dpi.
    width: 1500,
    height: 350,
    usedIn: 'The top of the printed lyric sheet',
    isDownloadable: false,
  },
]

/** The banner on the event's page, cropped from the top and bottom only. */
export const BANNER = {
  label: 'Page banner',
  // The public page's desktop size, doubled for sharp screens.
  width: 1600,
  height: 640,
  usedIn: 'The top of the event’s public page and this editor',
} as const

export function eventAsset(kind: EventAssetKind): EventAsset {
  const asset = EVENT_ASSETS.find((a) => a.kind === kind)
  if (!asset) throw new Error(`Unknown event asset: ${kind}`)
  return asset
}

/** What an asset shows: its own image or the cover, and the crop of it. */
export type ResolvedAsset = {
  /** `null` when there's neither; it falls back to a title card. */
  readonly url: string | null
  readonly isOwnImage: boolean
  readonly crop: AssetCrop
}

export function resolveAsset(args: {
  kind: EventAssetKind
  coverUrl: string | null
  coverPosition: number
  assetCrops: AssetCrops
  assetImages: Partial<Record<EventAssetKind, string>>
}): ResolvedAsset {
  const own = args.assetImages[args.kind] ?? null
  const crop =
    args.assetCrops[args.kind] ??
    (own ? { x: 50, y: 50 } : { x: 50, y: args.coverPosition })
  return { url: own ?? args.coverUrl, isOwnImage: own !== null, crop }
}

/** CSS `object-position` for a crop. */
export function objectPosition(crop: AssetCrop): string {
  return `${crop.x}% ${crop.y}%`
}
