import type { Metadata } from 'next'

import { EventsTable } from '@/components/songbook/events-table'
import { NewEventButton } from '@/components/songbook/new-event-button'

export const metadata: Metadata = { title: 'Events' }

/** Every event — pick one, or create a new one. */
export default function EventsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Events
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the songs for a gathering and print a lyric sheet for
            participants.
          </p>
        </div>
        {/* Phones read events; creating one is for a bigger screen. */}
        <div className="hidden md:block">
          <NewEventButton />
        </div>
      </header>
      <EventsTable />
    </main>
  )
}
