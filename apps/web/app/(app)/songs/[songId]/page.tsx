import type { Metadata } from 'next'

import { EditSong } from '@/components/songbook/edit-song'

export const metadata: Metadata = { title: 'Song' }

export default async function Page({
  params,
}: {
  params: Promise<{ songId: string }>
}) {
  const { songId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 md:px-8 md:py-10">
      {/* Keyed so read/edit mode starts fresh on each song. */}
      <EditSong key={songId} songId={songId} />
    </main>
  )
}
