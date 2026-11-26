import type { Metadata } from 'next'

import { SongForm } from '@/components/songbook/song-form'

export const metadata: Metadata = { title: 'New song' }

export default function NewSongPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-10 md:px-8">
      <SongForm />
    </main>
  )
}
