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
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <ArtistView artistId={artistId} />
    </main>
  )
}
