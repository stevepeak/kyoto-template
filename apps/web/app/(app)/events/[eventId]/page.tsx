import type { Metadata } from 'next'

import { EventView } from '@/components/songbook/event-view'
import { visitorCaller } from '@/lib/public-event'

/** The tab shows the event's own name; signed out or not found → "Event". */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventId: string }>
}): Promise<Metadata> {
  const { eventId } = await params
  const caller = await visitorCaller()
  const event = await caller.events.get({ id: eventId }).catch(() => null)
  return { title: event?.name ?? 'Event' }
}

export default async function Page({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <EventView eventId={eventId} />
    </main>
  )
}
