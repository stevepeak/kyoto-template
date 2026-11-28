import type { Metadata } from 'next'

import { NewSongButton } from '@/components/songbook/new-song-button'
import { SongsTable } from '@/components/songbook/songs-table'
import { TagManagerPopover } from '@/components/songbook/tag-manager-popover'

export const metadata: Metadata = { title: 'Songs' }

/** The songbook — pick a song, or add one. */
export default function SongsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Songs
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your songbook: search it, or filter by key, artist and tag.
          </p>
        </div>
        {/* Phones read songs; adding and tagging them is for a bigger screen. */}
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <TagManagerPopover />
          <NewSongButton />
        </div>
      </header>
      <SongsTable />
    </main>
  )
}
