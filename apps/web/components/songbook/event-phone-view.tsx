'use client'

import type { AppRouter } from '@app/api'
import type { inferRouterOutputs } from '@trpc/server'
import { ArrowLeft, ChevronRight, MapPin } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import { formatEventDate } from '@/lib/songbook/format-date'

type EventPhoneViewProps = {
  readonly event: inferRouterOutputs<AppRouter>['events']['get']
}

/**
 * The event page on a phone: when and where, and the set list to play
 * from — each song opens to read and steps on to the next. Editing the
 * event is for a bigger screen.
 */
export function EventPhoneView({ event }: EventPhoneViewProps): ReactElement {
  const when = [event.date ? formatEventDate(event.date) : null, event.time]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className="flex flex-col gap-6 pb-16">
      {/* Cancels `main`'s padding so the bar spans the screen. */}
      <nav className="sticky top-0 z-10 -mx-4 -mt-6 flex items-center gap-2 border-b border-border bg-background px-4 py-3 text-sm text-muted-foreground sm:-mx-6 sm:px-6">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Events
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">
          {event.icon ? `${event.icon} ` : ''}
          {event.name || 'Untitled event'}
        </h1>
        {when ? <p className="text-muted-foreground">{when}</p> : null}
        {event.location ? (
          event.mapsUrl ? (
            <a
              href={event.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-muted-foreground underline-offset-4 hover:underline"
            >
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              {event.location}
            </a>
          ) : (
            <p className="inline-flex items-center gap-1.5 text-muted-foreground">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              {event.location}
            </p>
          )
        ) : null}
        {event.artists.length > 0 ? (
          <p className="text-sm text-muted-foreground">
            With {event.artists.map((artist) => artist.name).join(', ')}
          </p>
        ) : null}
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Songs <span className="tabular-nums">{event.songs.length || ''}</span>
        </h2>
        {event.songs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No songs yet.
          </p>
        ) : (
          <ol className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {event.songs.map((song, index) => (
              <li key={song.id}>
                <Link
                  href={`/songs/${song.id}?event=${event.id}`}
                  className="flex items-center gap-3 px-4 py-3 active:bg-muted"
                >
                  <span className="w-5 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{song.title}</span>
                    {song.note ? (
                      <span className="truncate text-sm text-muted-foreground">
                        {song.note}
                      </span>
                    ) : null}
                  </span>
                  {song.key ? (
                    <span className="shrink-0 font-mono text-sm text-muted-foreground">
                      {song.key}
                    </span>
                  ) : null}
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      {event.description ? (
        <section className="rounded-lg bg-muted px-4 py-3">
          <MarkdownEditor
            key={event.description}
            value={event.description}
            readOnly
            className="text-muted-foreground dark:prose-invert"
          />
        </section>
      ) : null}
    </article>
  )
}
