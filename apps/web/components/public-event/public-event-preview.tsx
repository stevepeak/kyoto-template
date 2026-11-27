'use client'

import type { ReactElement } from 'react'

import { useBand } from '@/components/band/use-band'
import { EmptyState, LoadingState } from '@/components/states'
import { bandOrigin } from '@/lib/band-host'
import { trpc } from '@/lib/trpc'

import { PublicEventPage } from './public-event-page'

type PublicEventPreviewProps = {
  readonly eventId: string
}

/** A member's look at their band's event page, inside the editor. */
export function PublicEventPreview({
  eventId,
}: PublicEventPreviewProps): ReactElement {
  const band = useBand()
  const event = trpc.publicEvents.get.useQuery(
    { id: eventId, handle: band?.slug ?? '' },
    { enabled: band !== null },
  )
  if (!band || event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PublicEventPage
        event={event.data}
        // Only shown after the toggle is clicked, so `window` is there.
        url={`${bandOrigin({ handle: band.slug, appUrl: window.location.origin })}/e/${eventId}`}
        // Links stay in the app's host, where the session is.
        basePath={`/b/${band.slug}`}
      />
    </div>
  )
}
