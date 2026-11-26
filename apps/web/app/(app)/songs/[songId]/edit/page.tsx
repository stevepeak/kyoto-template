import type { Metadata } from 'next'

import { EditSong } from '@/components/songbook/edit-song'

export const metadata: Metadata = { title: 'Edit song' }

export default async function Page({
  params,
}: {
  params: Promise<{ songId: string }>
}) {
  const { songId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-8">
      <EditSong songId={songId} />
    </main>
  )
}
