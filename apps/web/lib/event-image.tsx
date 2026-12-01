import type { EventAssetKind } from '@app/db'
import { ImageResponse } from 'next/og'

import type { PublicEvent } from '@/components/public-event/public-event'
import { shareText } from '@/components/public-event/public-event-page'

import { PRODUCT_NAME } from './brand'
import { eventAsset, objectPosition, resolveAsset } from './event-assets'
import { eventCovers } from './event-covers'

/** The image as a `data:` URL, read straight from R2; `null` if it's gone. */
async function imageDataUrl(url: string): Promise<string | null> {
  const key = eventCovers.keyFromUrl(url)
  const object = key ? await eventCovers.bucket().get(key) : null
  if (!object) return null
  const type = object.httpMetadata?.contentType ?? 'image/png'
  const bytes = new Uint8Array(await object.arrayBuffer())
  // In chunks: spreading megabytes into one call overflows the stack.
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return `data:${type};base64,${btoa(binary)}`
}

/**
 * One of an event's assets, rendered at its size: its image (its own, or
 * the cover) cropped as the band chose — or, with no image or when the link
 * preview is set to the card, a title card of the event's details.
 * TODO: your brand's colours and font on the card.
 */
export async function renderEventImage(args: {
  event: PublicEvent
  kind: EventAssetKind
}): Promise<ImageResponse> {
  const { event } = args
  const { width, height } = eventAsset(args.kind)
  const asset = resolveAsset({ kind: args.kind, ...event })
  const isCard = args.kind === 'preview' && event.shareImage === 'card'
  const src = asset.url && !isCard ? await imageDataUrl(asset.url) : null

  if (src) {
    return new ImageResponse(
      <img
        src={src}
        alt=""
        width={width}
        height={height}
        style={{
          objectFit: 'cover',
          objectPosition: objectPosition(asset.crop),
        }}
      />,
      { width, height },
    )
  }

  // Laid out for 1200 wide; scaled for the other sizes.
  const scale = width / 1200
  const details = shareText(event)
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 96 * scale,
        background: 'linear-gradient(135deg, #111827 0%, #312e81 100%)',
        color: 'white',
      }}
    >
      {event.icon ? (
        <div style={{ fontSize: 96 * scale, lineHeight: 1 }}>{event.icon}</div>
      ) : null}
      <div
        style={{
          marginTop: 24 * scale,
          fontSize: 76 * scale,
          fontWeight: 700,
          letterSpacing: -2 * scale,
          lineHeight: 1.1,
        }}
      >
        {event.shareTitle ?? event.name}
      </div>
      {details ? (
        <div
          style={{
            marginTop: 28 * scale,
            fontSize: 36 * scale,
            color: '#c7d2fe',
          }}
        >
          {details}
        </div>
      ) : null}
      <div
        style={{ marginTop: 'auto', fontSize: 28 * scale, color: '#9ca3af' }}
      >
        {PRODUCT_NAME}
      </div>
    </div>,
    { width, height, emoji: 'twemoji' },
  )
}
