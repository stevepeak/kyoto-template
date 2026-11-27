'use client'

import type { ReactElement } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { PublicEventPage } from './public-event-page'

type PublicEventPreviewProps = {
  readonly eventId: string
}

/** The owner's look at their event's public page, inside the editor. */
export function PublicEventPreview({
  eventId,
}: PublicEventPreviewProps): ReactElement {
  const event = trpc.publicEvents.get.useQuery({ id: eventId })
  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PublicEventPage
        event={event.data}
        // Only shown after the toggle is clicked, so `window` is there.
        url={`${window.location.origin}/e/${eventId}`}
      />
    </div>
  )
}
