'use client'

import { ArrowLeft, Printer } from 'lucide-react'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'
import { useState, useSyncExternalStore } from 'react'

import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { PrintOptions } from './print-options'
import {
  type PrintGroup,
  PrintedSong,
  type PrintParts,
  SONG_PRINT_GROUPS,
} from './print-song'
import { SegmentedControl } from './segmented-control'
import { useFitToPage } from './use-fit-to-page'

type EventPart = 'name' | 'details' | 'qr'

const EVENT_GROUPS: PrintGroup<EventPart>[] = [
  {
    label: 'Event',
    parts: [
      { id: 'name', label: 'Name' },
      { id: 'details', label: 'Date, time & place' },
      { id: 'qr', label: 'QR code to the event' },
    ],
  },
]

type Pages = 'one' | 'many'
type Columns = 1 | 2

// TODO: A4 paper. The page's size and margins, matching `@page` below.
const PAGE_STYLE = '@media print { @page { size: letter; margin: 0.5in } }'

const noSubscribe = () => () => {}

interface EventSheetProps {
  eventId: string
}

/**
 * The participants' lyric sheet: every song of the event, each with the parts
 * the single-song print offers, fitted to one page or run over as many as it
 * takes. Colours are fixed (not theme tokens) so it prints as dark text on
 * white paper whatever the app theme is.
 */
export function EventSheet({ eventId }: EventSheetProps) {
  const event = trpc.events.get.useQuery({ id: eventId }, { retry: false })
  const [pages, setPages] = useState<Pages>('one')
  const [columns, setColumns] = useState<Columns>(1)
  const [eventShown, setEventShown] = useState<Record<EventPart, boolean>>({
    name: true,
    details: true,
    qr: true,
  })
  const [songShown, setSongShown] = useState<PrintParts>({
    title: true,
    artist: true,
    signature: false,
    qr: false,
    chordList: false,
    capo: false,
    about: true,
    lineChords: false,
    words: true,
    pronunciation: true,
    collapseRepeats: false,
    joinLines: false,
  })
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  )
  const isOnePage = pages === 'one'
  const { frameRef, measureRef, contentRef, fit } = useFitToPage({
    isOn: isOnePage,
    deps: event.data,
  })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { name, date, time, location, songs } = event.data

  const printed = songs.map((song) => ({
    id: song.id,
    capo: song.capo,
    song: { ...song, lyrics: song.lyrics ?? { lines: [] } },
  }))
  const details = [date ? formatEventDate(date) : null, time, location]
    .filter(Boolean)
    .join(' · ')
  // Every switch stays available; a part with nothing to print is skipped.
  const isEventOn = (part: EventPart) => {
    return eventShown[part] && (part !== 'details' || Boolean(details))
  }
  // TODO: a public event page, so the code works for people not signed in.
  const eventUrl = `${origin}/events/${eventId}`

  const print = () => {
    // The browser names the PDF after the page title.
    const pageTitle = document.title
    document.title = name
    window.print()
    document.title = pageTitle
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row print:block">
      <style>{PAGE_STYLE}</style>

      <aside className="flex shrink-0 flex-col gap-5 border-b bg-background p-5 md:sticky md:top-0 md:h-screen md:w-64 md:overflow-y-auto md:border-r md:border-b-0 print:hidden">
        <Link
          href={`/events/${eventId}`}
          className={`${secondaryButtonClass} self-start`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to event
        </Link>

        <div className="flex flex-col gap-3">
          <SegmentedControl
            label="Pages"
            options={[
              { value: 'one', label: 'Fit to one' },
              { value: 'many', label: 'As needed' },
            ]}
            value={pages}
            onChange={({ value }) => setPages(value)}
          />
          <SegmentedControl
            label="Columns"
            options={[
              { value: 1, label: 'One' },
              { value: 2, label: 'Two' },
            ]}
            value={columns}
            onChange={({ value }) => setColumns(value)}
          />
          {isOnePage && fit.zoom < 1 ? (
            <p
              className={`text-xs ${
                fit.overflows ? 'text-destructive' : 'text-muted-foreground'
              }`}
            >
              {fit.overflows
                ? 'Too much for one page — switch some parts off, use two columns, or print as many pages as needed.'
                : `Shrunk to ${Math.round(fit.zoom * 100)}% to fit. Switch parts off or use two columns for bigger text.`}
            </p>
          ) : null}
        </div>

        <PrintOptions
          groups={EVENT_GROUPS}
          isOn={(part) => eventShown[part]}
          isAvailable={() => true}
          onChange={({ part, isOn }) => {
            setEventShown({ ...eventShown, [part]: isOn })
          }}
        />
        <PrintOptions
          groups={SONG_PRINT_GROUPS.map((group) => ({
            ...group,
            label: `Songs · ${group.label}`,
          }))}
          isOn={(part) => songShown[part]}
          isAvailable={() => true}
          onChange={({ part, isOn }) => {
            setSongShown({ ...songShown, [part]: isOn })
          }}
        />

        <button
          type="button"
          onClick={print}
          className={`${primaryButtonClass} mt-auto`}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </button>
      </aside>

      <div className="flex-1 overflow-x-auto p-6 print:overflow-visible print:p-0">
        {/* A US Letter page: 8.5in × 11in with 0.5in margins. */}
        <article className="mx-auto min-h-[11in] w-[8.5in] bg-[#fff] p-[0.5in] text-[#111] shadow-sm print:min-h-0 print:w-auto print:p-0 print:shadow-none">
          {/* One page is 10in tall inside the margins; a hair less keeps
              rounding from spilling onto a second, blank page. */}
          <div
            ref={frameRef}
            className={isOnePage ? 'h-[9.95in] overflow-hidden' : undefined}
          >
            <div ref={measureRef}>
              <div ref={contentRef}>
                {isEventOn('name') ||
                isEventOn('details') ||
                isEventOn('qr') ? (
                  <header className="mb-4 flex items-start gap-4 border-b border-[#bbb] pb-3">
                    <div className="min-w-0 flex-1">
                      {isEventOn('name') ? (
                        <h1 className="text-3xl font-bold tracking-tight">
                          {name}
                        </h1>
                      ) : null}
                      {isEventOn('details') ? (
                        <p className="mt-1 text-[#555]">{details}</p>
                      ) : null}
                    </div>
                    {isEventOn('qr') && origin ? (
                      <QRCodeSVG
                        value={eventUrl}
                        size={80}
                        marginSize={0}
                        bgColor="#fff"
                        fgColor="#111"
                        title={`Open ${name}`}
                        className="shrink-0"
                      />
                    ) : null}
                  </header>
                ) : null}

                {songs.length === 0 ? (
                  <p className="text-[#555] print:hidden">
                    No songs chosen for this event yet.
                  </p>
                ) : null}

                <div
                  style={{ columnCount: columns }}
                  className="gap-x-[0.4in] [column-rule:1px_solid_#ddd]"
                >
                  {printed.map(({ id, song, capo }) => (
                    <section
                      key={id}
                      className="mb-4 break-inside-avoid border-b border-[#ddd] pb-4 last:mb-0 last:border-b-0 last:pb-0"
                    >
                      <PrintedSong
                        song={song}
                        capo={capo}
                        shown={songShown}
                        songUrl={`${origin}/songs/${id}`}
                        level={2}
                      />
                    </section>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}
