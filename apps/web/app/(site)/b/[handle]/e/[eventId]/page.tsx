import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import {
  PublicEventPage,
  shareText,
} from '@/components/public-event/public-event-page'
import {
  bandSiteBase,
  bandSiteUrl,
  loadPublicEvent,
  publicEventPath,
  publicEventUrl,
} from '@/lib/public-event'

type PageProps = { params: Promise<{ handle: string; eventId: string }> }

/** Link previews: the share title, description and image the band chose. */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { handle, eventId } = await params
  const event = await loadPublicEvent(handle, eventId)
  if (!event) return { title: 'Event not found', robots: { index: false } }

  const title = event.shareTitle ?? event.name
  const description = event.shareDescription ?? (shareText(event) || undefined)
  // Cropped and sized as the band set it on the Marketing tab.
  const image = bandSiteUrl({
    handle,
    path: `${publicEventPath(eventId)}/image/preview`,
  })
  const url = publicEventUrl({ handle, eventId })
  const images = [{ url: image, alt: title }]
  return {
    title,
    description,
    alternates: { canonical: url },
    // A draft is only ever a member's preview.
    robots: event.isLive ? undefined : { index: false },
    openGraph: {
      title,
      description,
      url,
      siteName: event.band.name,
      type: 'website',
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

/** An event's public page — anyone with the link, once it's live. */
export default async function Page({ params }: PageProps) {
  const { handle, eventId } = await params
  const event = await loadPublicEvent(handle, eventId)
  if (!event) notFound()

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 md:py-12">
      {event.isOwner ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-4 py-2 text-sm">
          <span className="text-muted-foreground">
            {event.isLive
              ? 'This is your band’s public page for this event.'
              : 'Not live yet — only your band can see this page.'}
          </span>
          <Link
            href={`/events/${eventId}`}
            className="font-medium text-primary hover:text-primary-hover"
          >
            Edit event
          </Link>
        </div>
      ) : null}
      <PublicEventPage
        event={event}
        url={publicEventUrl({ handle, eventId })}
        basePath={await bandSiteBase(handle)}
      />
    </main>
  )
}
