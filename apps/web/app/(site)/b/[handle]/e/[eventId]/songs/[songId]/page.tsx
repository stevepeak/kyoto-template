import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PublicSongPage } from '@/components/public-event/public-song-page'
import { loadPublicSong, publicEventPath } from '@/lib/public-event'

type PageProps = { params: Promise<{ eventId: string; songId: string }> }

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { eventId, songId } = await params
  const song = await loadPublicSong(eventId, songId)
  if (!song) return { title: 'Song not found', robots: { index: false } }
  const title = `${song.title} — ${song.event.name}`
  const description = song.artist
    ? `${song.title} by ${song.artist}: chords and lyrics.`
    : `${song.title}: chords and lyrics.`
  return {
    title,
    description,
    alternates: {
      canonical: `${publicEventPath(eventId)}/songs/${songId}`,
    },
    // The event's card stands in for the song's own.
    openGraph: {
      title,
      description,
      images: [`${publicEventPath(eventId)}/card`],
    },
    twitter: { card: 'summary_large_image', title, description },
  }
}

/** A song on a live event's public song list — chords, karaoke, piano. */
export default async function Page({ params }: PageProps) {
  const { eventId, songId } = await params
  const song = await loadPublicSong(eventId, songId)
  if (!song) notFound()
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 md:py-12">
      <PublicSongPage song={song} />
    </main>
  )
}
