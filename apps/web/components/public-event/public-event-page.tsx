import { Calendar, MapPin, Users } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { ShareLinks } from '@/components/share/share-links'
import { EVENT_LINKS } from '@/components/songbook/event-links'
import { formatLongEventDate } from '@/lib/songbook/format-date'

import { JoinFansForm } from './join-fans-form'
import type { PublicEvent } from './public-event'
import { PublicEventArtists } from './public-event-artists'
import { RsvpForm } from './rsvp-form'
import { StaticLinkPills } from './static-link-pills'

type PublicEventPageProps = {
  readonly event: PublicEvent
  /** The page's absolute URL, to share. */
  readonly url: string
  /** What the band site's links start with: `''` on its subdomain, else
   * `/b/<handle>` (see `bandSiteBase`). */
  readonly basePath: string
}

/** The text a share or link preview leads with. */
export function shareText(event: {
  name: string
  date: string | null
  time: string | null
  location: string | null
}): string {
  const when = [event.date ? formatLongEventDate(event.date) : null, event.time]
    .filter(Boolean)
    .join(' · ')
  return [when, event.location].filter(Boolean).join(' — ')
}

/**
 * An event as the public sees it (`<band site>/e/<id>`, and members' preview):
 * cover, when and where, who's playing, the description, optionally the
 * songs and the RSVP count, the RSVP form, and joining the band's fans.
 */
export function PublicEventPage({
  event,
  url,
  basePath,
}: PublicEventPageProps): ReactElement {
  const title = event.shareTitle ?? event.name
  const text = event.shareDescription ?? shareText(event)

  return (
    <article className="flex flex-col gap-8">
      <div className="flex flex-col">
        {event.coverUrl ? (
          <img
            src={event.coverUrl}
            alt=""
            style={{ objectPosition: `center ${event.coverPosition}%` }}
            className="h-48 w-full rounded-xl object-cover md:h-64"
          />
        ) : null}
        <header
          className={`flex flex-col gap-3 ${event.coverUrl && event.icon ? '-mt-8 px-2' : 'pt-2'}`}
        >
          {event.icon ? (
            <span className="text-6xl leading-none" aria-hidden="true">
              {event.icon}
            </span>
          ) : null}
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
            {event.name}
          </h1>
          <div className="flex flex-col gap-1.5 text-muted-foreground">
            {event.date || event.time ? (
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                {[
                  event.date ? formatLongEventDate(event.date) : null,
                  event.time,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            ) : null}
            {event.location ? (
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                {event.location}
              </p>
            ) : null}
            {event.rsvpCount !== null && event.rsvpCount > 0 ? (
              <p className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                {event.rsvpCount} going
                {event.showRsvpCount ? null : (
                  <span className="text-xs">(only you see this)</span>
                )}
              </p>
            ) : null}
          </div>
          <StaticLinkPills
            specs={EVENT_LINKS}
            values={event}
            labels={{ mapsUrl: 'Directions' }}
          />
        </header>
      </div>

      <PublicEventArtists artists={event.artists} />

      {event.description ? (
        <MarkdownEditor
          key={event.description}
          value={event.description}
          readOnly
          className="dark:prose-invert prose-base"
        />
      ) : null}

      {event.isRsvpOpen ? (
        <RsvpForm
          eventId={event.id}
          handle={event.band.slug}
          isLive={event.isLive}
        />
      ) : null}

      {event.songs.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
            Songs
          </h2>
          <ol className="divide-y divide-border rounded-lg border border-border bg-card">
            {event.songs.map((song, index) => (
              <li key={song.id} className="flex gap-3 px-4 py-2.5">
                <span className="w-5 text-sm text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <Link
                  href={`${basePath}/e/${event.id}/songs/${song.id}`}
                  className="font-medium hover:underline"
                >
                  {song.title}
                </Link>
                {song.artist ? (
                  <span className="text-sm text-muted-foreground">
                    {song.artist}
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <JoinFansForm
        eventId={event.id}
        handle={event.band.slug}
        bandName={event.band.name}
        isLive={event.isLive}
      />

      <footer className="flex flex-col items-center gap-1 border-t border-border pt-6">
        <p className="text-sm text-muted-foreground">Share this event</p>
        <ShareLinks
          networks={['facebook', 'instagram', 'email']}
          url={url}
          title={title}
          text={text ? `${title} — ${text}` : title}
        />
      </footer>
    </article>
  )
}
