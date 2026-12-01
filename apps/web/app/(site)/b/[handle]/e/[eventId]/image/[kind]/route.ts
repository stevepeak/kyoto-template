import { EVENT_ASSETS } from '@/lib/event-assets'
import { renderEventImage } from '@/lib/event-image'
import { loadPublicEvent } from '@/lib/public-event'

/**
 * An event's asset as a PNG at its size: the link preview (`og:image`), or
 * an Instagram post or story to download (`?download`).
 */
export async function GET(
  req: Request,
  {
    params,
  }: { params: Promise<{ handle: string; eventId: string; kind: string }> },
) {
  const { handle, eventId, kind } = await params
  const asset = EVENT_ASSETS.find((a) => a.kind === kind)
  if (!asset) return new Response('Not found', { status: 404 })
  const event = await loadPublicEvent(handle, eventId)
  if (!event) return new Response('Not found', { status: 404 })

  const response = await renderEventImage({ event, kind: asset.kind })
  // Short: it changes with the event. A draft's is only for its band.
  response.headers.set(
    'Cache-Control',
    `${event.isLive ? 'public' : 'private'}, max-age=300`,
  )
  if (new URL(req.url).searchParams.has('download')) {
    const name = event.name.replaceAll(/[^\w-]+/g, '-').toLowerCase()
    response.headers.set(
      'Content-Disposition',
      `attachment; filename="${name}-${asset.kind}.png"`,
    )
  }
  return response
}
