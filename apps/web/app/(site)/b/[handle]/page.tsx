import { Calendar, MapPin, Repeat } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { SubscribeForm } from '@/components/band-site/subscribe-form'
import { SuggestSongForm } from '@/components/band-site/suggest-song-form'
import { formatLongEventDate } from '@/lib/songbook/format-date'
import { bandSiteBase, bandSiteUrl, loadBandHome } from '@/lib/public-event'

type PageProps = { params: Promise<{ handle: string }> }

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { handle } = await params
  const home = await loadBandHome(handle)
  if (!home) return { title: 'Band not found', robots: { index: false } }
  const url = bandSiteUrl({ handle })
  // TODO: a band bio and photo, for a richer link preview.
  return {
    title: home.band.name,
    alternates: { canonical: url },
    openGraph: { title: home.band.name, url, siteName: home.band.name },
  }
}

const sectionTitleClass =
  'text-sm font-semibold tracking-wide text-muted-foreground uppercase'

/**
 * A band's public home page (`<handle>.<app host>`): its regular gatherings,
 * upcoming live events, public songs, and ways for fans to reach it.
 */
export default async function BandHomePage({ params }: PageProps) {
  const { handle } = await params
  const home = await loadBandHome(handle)
  if (!home) notFound()
  const base = await bandSiteBase(handle)
  const { band, regularEvents, upcomingEvents, songs } = home

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-4 py-10 md:py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">{band.name}</h1>
      </header>

      {regularEvents.length > 0 || upcomingEvents.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitleClass}>Come play with us</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {regularEvents.map((event) => (
              <li key={event.id} className="flex flex-col gap-0.5 px-4 py-3">
                <span className="font-medium">{event.name}</span>
                <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    {event.schedule}
                  </span>
                  {event.location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {event.location}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
            {upcomingEvents.map((event) => (
              <li key={event.id}>
                <Link
                  href={`${base}/e/${event.id}`}
                  className="flex flex-col gap-0.5 px-4 py-3 hover:bg-muted"
                >
                  <span className="font-medium">
                    {event.icon ? `${event.icon} ` : ''}
                    {event.name}
                  </span>
                  <span className="flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                    {event.date ? (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatLongEventDate(event.date)}
                        {event.time ? ` · ${event.time}` : ''}
                      </span>
                    ) : null}
                    {event.location ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {event.location}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {songs.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitleClass}>Songs we play</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {songs.map((song) => (
              <li
                key={song.id}
                className="flex items-baseline gap-3 px-4 py-2.5"
              >
                <span className="font-medium">{song.title}</span>
                {song.artist ? (
                  <span className="text-sm text-muted-foreground">
                    {song.artist}
                  </span>
                ) : null}
                {song.youtubeUrl ? (
                  <a
                    href={song.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto text-sm text-primary hover:text-primary-hover"
                  >
                    Listen
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitleClass}>Suggest a song</h2>
        <SuggestSongForm handle={band.slug} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className={sectionTitleClass}>Hear about new events</h2>
        <SubscribeForm handle={band.slug} />
      </section>
    </main>
  )
}
