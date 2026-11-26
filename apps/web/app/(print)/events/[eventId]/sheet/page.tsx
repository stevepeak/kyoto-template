import type { Metadata } from 'next'

import { EventSheet } from '@/components/songbook/event-sheet'

export const metadata: Metadata = { title: 'Lyric sheet' }

export default async function Page({
  params,
}: {
  params: Promise<{ eventId: string }>
}) {
  const { eventId } = await params
  return (
    <main className="min-h-screen bg-muted print:bg-transparent">
      <EventSheet eventId={eventId} />
    </main>
  )
}
