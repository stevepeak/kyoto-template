import { ImageResponse } from 'next/og'

import { shareText } from '@/components/public-event/public-event-page'
import { PRODUCT_NAME } from '@/lib/brand'
import { loadPublicEvent } from '@/lib/public-event'

const SIZE = { width: 1200, height: 630 }

/**
 * The link-preview card for an event with no cover, or whose owner chose
 * the card: icon, name, when and where.
 * TODO: your brand's colours and font.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ handle: string; eventId: string }> },
) {
  const { handle, eventId } = await params
  const event = await loadPublicEvent(handle, eventId)
  if (!event) return new Response('Not found', { status: 404 })

  const details = shareText(event)
  const response = new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 96,
        background: 'linear-gradient(135deg, #111827 0%, #312e81 100%)',
        color: 'white',
      }}
    >
      {event.icon ? (
        <div style={{ fontSize: 96, lineHeight: 1 }}>{event.icon}</div>
      ) : null}
      <div
        style={{
          marginTop: 24,
          fontSize: 76,
          fontWeight: 700,
          letterSpacing: -2,
          lineHeight: 1.1,
        }}
      >
        {event.shareTitle ?? event.name}
      </div>
      {details ? (
        <div style={{ marginTop: 28, fontSize: 36, color: '#c7d2fe' }}>
          {details}
        </div>
      ) : null}
      <div style={{ marginTop: 'auto', fontSize: 28, color: '#9ca3af' }}>
        {PRODUCT_NAME}
      </div>
    </div>,
    { ...SIZE, emoji: 'twemoji' },
  )
  // Short: the card changes with the event.
  response.headers.set('Cache-Control', 'public, max-age=300')
  return response
}
