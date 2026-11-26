import type { Metadata } from 'next'

import { EventView } from '@/components/songbook/event-view'

export const metadata: Metadata = { title: 'Event' }

export default async function Page({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-8">
      <EventView eventId={eventId} />
    </main>
  )
}
