'use client'

import { ArrowLeft, Printer } from 'lucide-react'
import Link from 'next/link'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

const headingClass =
  'mt-4 mb-1 text-[11px] font-semibold tracking-widest text-[#666] uppercase'

interface EventSheetProps {
  eventId: string
}

/**
 * The participants' lyric sheet. Colours are fixed (not theme tokens) so it
 * prints as dark text on white paper whatever the app theme is.
 */
export function EventSheet({ eventId }: EventSheetProps) {
  const event = trpc.events.get.useQuery({ id: eventId }, { retry: false })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { name, date, songs } = event.data

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 print:max-w-none print:p-0">
      <div className="mb-6 flex items-center justify-between gap-2 print:hidden">
        <Link href={`/events/${eventId}`} className={secondaryButtonClass}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to event
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className={primaryButtonClass}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </button>
      </div>

      <div className="rounded-lg bg-[#fff] p-10 text-[#111] shadow-sm print:rounded-none print:p-0 print:shadow-none">
        <header className="border-b border-[#bbb] pb-4">
          <h1 className="text-3xl font-bold tracking-tight">{name}</h1>
          {date ? (
            <p className="mt-1 text-[#555]">{formatEventDate(date)}</p>
          ) : null}
        </header>

        {songs.length === 0 ? (
          <p className="mt-6 text-[#555] print:hidden">
            No songs chosen for this event yet.
          </p>
        ) : null}

        {songs.map((song) => (
          <section
            key={song.id}
            className="break-inside-avoid border-b border-[#ddd] py-6 last:border-b-0"
          >
            <h2 className="text-2xl font-bold tracking-tight">{song.title}</h2>
            {song.artist ? <p className="text-[#555]">{song.artist}</p> : null}
            {/* TODO: the song's lyrics, once the chart editor exists. */}
            {song.meaning || song.pronunciation ? (
              <div className="mt-2 grid grid-cols-2 gap-8 text-[15px]">
                {song.meaning ? (
                  <div>
                    <h3 className={headingClass}>Meaning</h3>
                    <MarkdownEditor
                      readOnly
                      value={song.meaning}
                      className=""
                    />
                  </div>
                ) : null}
                {song.pronunciation ? (
                  <div>
                    <h3 className={headingClass}>Pronunciation</h3>
                    <MarkdownEditor
                      readOnly
                      value={song.pronunciation}
                      className=""
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  )
}
