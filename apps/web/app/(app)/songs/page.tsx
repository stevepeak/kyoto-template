import { Plus, Tags } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { SongsTable } from '@/components/songbook/songs-table'

export const metadata: Metadata = { title: 'Songs' }

/** The songbook — pick a song, or add one. */
export default function SongsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10 md:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Songs
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your songbook: search it, or filter by key, artist and tag.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/songs/tags"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted"
          >
            <Tags className="h-4 w-4" aria-hidden="true" />
            Manage tags
          </Link>
          <Link
            href="/songs/new"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New song
          </Link>
        </div>
      </header>
      <SongsTable />
    </main>
  )
}
