import type { Metadata } from 'next'

import { ArtistsTable } from '@/components/songbook/artists-table'
import { NewArtistForm } from '@/components/songbook/new-artist-form'

export const metadata: Metadata = { title: 'Artists' }

/** The musicians you play with — pick one, or add a new one. */
export default function ArtistsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Artists
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep contacts for the musicians you play with, and book them for
            events.
          </p>
        </div>
        <NewArtistForm />
      </header>
      <ArtistsTable />
    </main>
  )
}
