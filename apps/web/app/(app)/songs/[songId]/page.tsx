import type { Metadata } from 'next'

import { SongView } from '@/components/songbook/song-view'

export const metadata: Metadata = { title: 'Song' }

export default async function Page({
  params,
}: {
  params: Promise<{ songId: string }>
}) {
  const { songId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-8">
      <SongView songId={songId} />
    </main>
  )
}
