'use client'

import {
  ArrowLeft,
  CalendarDays,
  type LucideIcon,
  Music,
  PenLine,
  Printer,
  StickyNote,
} from 'lucide-react'
import Link from 'next/link'
import { QRCodeSVG } from 'qrcode.react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import { MarkdownEditor } from '@/components/markdown/markdown-editor'
import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { eventHeadingDoc, songDoc } from './print-doc'
import { PrintEditor } from './print-editor'
import { PrintOptions } from './print-options'
import {
  type PrintGroup,
  PrintedSong,
  type PrintParts,
  SONG_PRINT_GROUPS,
} from './print-song'
import { SegmentedControl } from './segmented-control'
import { useFitToPage } from './use-fit-to-page'

type EventPart = 'cover' | 'name' | 'details' | 'description' | 'qr'

const EVENT_GROUPS: PrintGroup<EventPart>[] = [
  {
    label: 'Heading',
    parts: [
      { id: 'cover', label: 'Header image' },
      { id: 'name', label: 'Name' },
      { id: 'details', label: 'Date, time & place' },
      { id: 'description', label: 'Description' },
      { id: 'qr', label: 'QR code to the event' },
    ],
  },
]

type Pages = 'one' | 'many'
type Columns = 1 | 2

// TODO: A4 paper. The page's size and margins, matching `@page` below.
const PAGE_STYLE = '@media print { @page { size: letter; margin: 0.5in } }'

/** A column's text width: 7.5in inside the margins, less the 0.4in gap
 * when there are two. */
const COLUMN_WIDTH_PX: Record<Columns, number> = {
  1: 7.5 * 96,
  2: ((7.5 - 0.4) * 96) / 2,
}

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
    cover: false,
    name: true,
    details: true,
    description: false,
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
    alt: true,
    notes: true,
    sections: true,
    collapseRepeats: false,
    joinLines: false,
  })
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  )
  // Customizing turns the sheet into a page to edit; going back drops edits.
  const [isCustomizing, setIsCustomizing] = useState(false)
  const isOnePage = pages === 'one'
  const { frameRef, measureRef, contentRef, fit } = useFitToPage({
    isOn: isOnePage,
    deps: event.data,
  })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { name, coverUrl, description, date, time, location, songs } =
    event.data

  const printed = songs.map((song) => ({
    id: song.id,
    capo: song.capo,
    song: { ...song, lyrics: song.lyrics ?? { lines: [] } },
  }))
  const details = [date ? formatEventDate(date) : null, time, location]
    .filter(Boolean)
    .join(' · ')
  const isEventAvailable = (part: EventPart) => {
    if (part === 'cover') return Boolean(coverUrl)
    if (part === 'details') return Boolean(details)
    if (part === 'description') return Boolean(description?.trim())
    return true
  }
  const isEventOn = (part: EventPart) => {
    return eventShown[part] && isEventAvailable(part)
  }
  const cover =
    isEventOn('cover') && coverUrl ? (
      <img
        src={coverUrl}
        alt=""
        className="mb-4 h-[1.75in] w-full rounded-md object-cover"
      />
    ) : null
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

        <SidebarSection icon={StickyNote} title="Paper">
          <SegmentedControl
            label="Pages"
            options={[
              { value: 'one', label: 'Fit to one' },
              { value: 'many', label: 'As needed' },
            ]}
            value={pages}
            onChange={({ value }) => setPages(value)}
          />
          {/* Joined lines are packed to the column, so it's fixed while
              customizing. */}
          {isCustomizing ? null : (
            <SegmentedControl
              label="Columns"
              options={[
                { value: 1, label: 'One' },
                { value: 2, label: 'Two' },
              ]}
              value={columns}
              onChange={({ value }) => setColumns(value)}
            />
          )}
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
        </SidebarSection>

        {isCustomizing ? (
          <SidebarSection icon={PenLine} title="Customize">
            <p className="text-sm text-muted-foreground">
              Type to change the page, or select text to bold, colour or
              highlight it. Edits aren&apos;t saved, and going back drops them.
            </p>
            <button
              type="button"
              onClick={() => setIsCustomizing(false)}
              className={`${secondaryButtonClass} self-start`}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to options
            </button>
          </SidebarSection>
        ) : (
          <>
            <SidebarSection
              icon={CalendarDays}
              title="Event"
              hint="Printed once, at the top."
            >
              <PrintOptions
                groups={EVENT_GROUPS}
                isOn={isEventOn}
                isAvailable={isEventAvailable}
                onChange={({ part, isOn }) => {
                  setEventShown({ ...eventShown, [part]: isOn })
                }}
              />
            </SidebarSection>

            <SidebarSection
              icon={Music}
              title="Each song"
              hint={`Applies to all ${songs.length} ${
                songs.length === 1 ? 'song' : 'songs'
              }.`}
            >
              <PrintOptions
                groups={SONG_PRINT_GROUPS}
                isOn={(part) => songShown[part]}
                isAvailable={() => true}
                onChange={({ part, isOn }) => {
                  setSongShown({ ...songShown, [part]: isOn })
                }}
              />
              <button
                type="button"
                onClick={() => setIsCustomizing(true)}
                className={`${secondaryButtonClass} self-start`}
              >
                <PenLine className="h-4 w-4" aria-hidden="true" />
                Customize
              </button>
              <p className="text-xs text-muted-foreground">
                Turns the sheet into a page you can type on and style.
                Songs&apos; QR codes aren&apos;t included.
              </p>
            </SidebarSection>
          </>
        )}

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
                {cover}
                {isCustomizing ? (
                  <div className="relative">
                    {isEventOn('qr') && origin ? (
                      <QRCodeSVG
                        value={eventUrl}
                        size={80}
                        marginSize={0}
                        bgColor="#fff"
                        fgColor="#111"
                        title={`Open ${name}`}
                        className="absolute top-0 right-0"
                      />
                    ) : null}
                    <PrintEditor
                      widthPx={COLUMN_WIDTH_PX[columns]}
                      className={`${
                        isEventOn('qr')
                          ? '[&_.ProseMirror>:nth-child(-n+2)]:pr-24'
                          : ''
                      } ${
                        columns === 2
                          ? '[&_.ProseMirror]:columns-2 [&_.ProseMirror]:gap-x-[0.4in] [&_.ProseMirror]:[column-rule:1px_solid_#ddd]'
                          : ''
                      }`}
                      build={({ parseMarkdown, widthCh }) => {
                        const heading = eventHeadingDoc({
                          name: isEventOn('name') ? name : null,
                          details: isEventOn('details') ? details : null,
                        })
                        return [
                          ...heading,
                          ...(isEventOn('description') && description
                            ? parseMarkdown(description)
                            : []),
                          ...(heading.length > 0
                            ? [
                                {
                                  type: 'horizontalRule',
                                  attrs: { wide: true },
                                },
                              ]
                            : []),
                          ...printed.flatMap(({ song, capo }, i) => [
                            ...(i > 0 ? [{ type: 'horizontalRule' }] : []),
                            ...songDoc({
                              song,
                              capo,
                              shown: songShown,
                              level: 2,
                              widthCh,
                              parseMarkdown,
                            }),
                          ]),
                        ]
                      }}
                    />
                  </div>
                ) : (
                  <>
                    {isEventOn('name') ||
                    isEventOn('details') ||
                    isEventOn('description') ||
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
                          {isEventOn('description') && description ? (
                            <div className="mt-2 text-[15px]">
                              <MarkdownEditor
                                readOnly
                                value={description}
                                className=""
                              />
                            </div>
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
                  </>
                )}
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}

interface SidebarSectionProps {
  icon: LucideIcon
  title: string
  hint?: string
  children: ReactNode
}

/** One block of the sheet's options. */
function SidebarSection({
  icon: Icon,
  title,
  hint,
  children,
}: SidebarSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <header>
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          {title}
        </h2>
        {hint ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        ) : null}
      </header>
      {children}
    </section>
  )
}
