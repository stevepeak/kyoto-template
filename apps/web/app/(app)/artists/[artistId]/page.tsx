import type { Metadata } from 'next'

import { ArtistView } from '@/components/songbook/artist-view'

export const metadata: Metadata = { title: 'Artist' }

export default async function Page({
  params,
}: {
  params: Promise<{ artistId: string }>
}) {
  const { artistId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-8">
      <ArtistView artistId={artistId} />
    </main>
  )
}
