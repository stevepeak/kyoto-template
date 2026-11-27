import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import {
  PublicEventPage,
  shareText,
} from '@/components/public-event/public-event-page'
import { PRODUCT_NAME } from '@/lib/brand'
import {
  loadPublicEvent,
  publicEventPath,
  publicEventUrl,
} from '@/lib/public-event'

type PageProps = { params: Promise<{ eventId: string }> }

/** Link previews: the share title, description and image the owner chose. */
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { eventId } = await params
  const event = await loadPublicEvent(eventId)
  if (!event) return { title: 'Event not found', robots: { index: false } }

  const title = event.shareTitle ?? event.name
  const description = event.shareDescription ?? (shareText(event) || undefined)
  const image =
    event.shareImage === 'cover' && event.coverUrl
      ? event.coverUrl
      : `${publicEventPath(eventId)}/card`
  const images = [{ url: image, alt: title }]
  return {
    title,
    description,
    alternates: { canonical: publicEventPath(eventId) },
    // A draft is only ever the owner's preview.
    robots: event.isLive ? undefined : { index: false },
    openGraph: {
      title,
      description,
      url: publicEventPath(eventId),
      siteName: PRODUCT_NAME,
      type: 'website',
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

/** An event's public page — anyone with the link, once it's live. */
export default async function Page({ params }: PageProps) {
  const { eventId } = await params
  const event = await loadPublicEvent(eventId)
  if (!event) notFound()

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 md:py-12">
      {event.isOwner ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted px-4 py-2 text-sm">
          <span className="text-muted-foreground">
            {event.isLive
              ? 'This is your event’s public page.'
              : 'Not live yet — only you can see this page.'}
          </span>
          <Link
            href={`/events/${eventId}`}
            className="font-medium text-primary hover:text-primary-hover"
          >
            Edit event
          </Link>
        </div>
      ) : null}
      <PublicEventPage event={event} url={publicEventUrl(eventId)} />
    </main>
  )
}
