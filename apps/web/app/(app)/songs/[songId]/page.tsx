import type { Metadata } from 'next'

import { EditSong } from '@/components/songbook/edit-song'
import { visitorCaller } from '@/lib/public-event'

/** The tab shows the song's own title; signed out or not found → "Song". */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ songId: string }>
}): Promise<Metadata> {
  const { songId } = await params
  const caller = await visitorCaller()
  const song = await caller.songs.get({ id: songId }).catch(() => null)
  return { title: song?.title ?? 'Song' }
}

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
