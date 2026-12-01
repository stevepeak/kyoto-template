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
import { type ReactNode, useState, useSyncExternalStore } from 'react'

import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { objectPosition, resolveAsset } from '@/lib/event-assets'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { InstrumentPicker } from './instrument-picker'
import { PrintArtistOrder } from './print-artist-order'
import { eventDoc, songDoc } from './print-doc'
import { PrintEditor } from './print-editor'
import { PrintOptions } from './print-options'
import {
  type ChordInstrument,
  type PrintGroup,
  type PrintParts,
  SONG_PRINT_GROUPS,
} from './print-song'
import { artistLink } from './printed-artists'
import { SegmentedControl } from './segmented-control'
import { useFitToPage } from './use-fit-to-page'
import { confirmLeave, useLeaveWarning } from './use-leave-warning'

type EventPart =
  | 'cover'
  | 'name'
  | 'details'
  | 'description'
  | 'qr'
  | 'artists'
  | 'artistPhotos'
  | 'artistLinks'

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
  {
    label: 'Artists',
    parts: [
      { id: 'artists', label: 'Artists' },
      { id: 'artistPhotos', label: 'Avatars', isNested: true },
      { id: 'artistLinks', label: 'Social link', isNested: true },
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
  const [pages, setPages] = useState<Pages>('many')
  const [columns, setColumns] = useState<Columns>(2)
  // The artists' ids in the order they print; `null` keeps the event's.
  const [artistOrder, setArtistOrder] = useState<string[] | null>(null)
  const [eventShown, setEventShown] = useState<Record<EventPart, boolean>>({
    cover: false,
    name: true,
    details: true,
    description: false,
    qr: true,
    artists: true,
    artistPhotos: true,
    artistLinks: true,
  })
  const [songShown, setSongShown] = useState<PrintParts>({
    title: true,
    artist: false,
    signature: false,
    qr: false,
    chordList: false,
    capo: false,
    about: true,
    lineChords: false,
    words: true,
    pronunciation: true,
    alt: false,
    notes: false,
    sections: false,
    collapseRepeats: false,
    joinLines: false,
  })
  const [instrument, setInstrument] = useState<ChordInstrument>('guitar')
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  )
  // The sheet is always the editor; customizing makes it editable and locks
  // the settings, with no going back to them.
  const [isCustomizing, setIsCustomizing] = useState(false)
  useLeaveWarning({ isOn: isCustomizing })
  const isOnePage = pages === 'one'
  const { frameRef, measureRef, contentRef, fit } = useFitToPage({
    isOn: isOnePage,
    deps: event.data,
  })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { name, description, date, time, location, songs } = event.data
  // The sheet's own header image, or its crop of the cover.
  const header = resolveAsset({ kind: 'print', ...event.data })
  const artists = inOrder({ items: event.data.artists, ids: artistOrder })
  const moveArtist = ({ index, by }: { index: number; by: -1 | 1 }) => {
    const ids = artists.map((artist) => artist.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(index + by, 0, moved)
    setArtistOrder(ids)
  }

  const printed = songs.map((song) => ({
    id: song.id,
    capo: song.capo,
    song: { ...song, lyrics: song.lyrics ?? { lines: [] } },
  }))
  const details = [date ? formatEventDate(date) : null, time, location]
    .filter(Boolean)
    .join(' · ')
  const isEventAvailable = (part: EventPart) => {
    if (part === 'cover') return Boolean(header.url)
    if (part === 'details') return Boolean(details)
    if (part === 'description') return Boolean(description?.trim())
    if (part === 'artists') return artists.length > 0
    if (part === 'artistPhotos') return eventShown.artists && artists.length > 0
    if (part === 'artistLinks') {
      return (
        eventShown.artists &&
        artists.some((artist) => artistLink({ artist }) !== null)
      )
    }
    return true
  }
  const isEventOn = (part: EventPart) => {
    return eventShown[part] && isEventAvailable(part)
  }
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
          onClick={(e) => {
            if (!confirmLeave({ isOn: isCustomizing })) e.preventDefault()
          }}
          className={`${secondaryButtonClass} self-start`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to event
        </Link>

        <SidebarSection icon={StickyNote} title="Paper">
          {isCustomizing ? null : (
            <>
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
            </>
          )}
          {isCustomizing ? (
            <p className="text-sm text-muted-foreground">
              {isOnePage ? 'Fit to one page' : 'As many pages as needed'} ·{' '}
              {columns === 1 ? 'One column' : 'Two columns'}
            </p>
          ) : null}
          {isOnePage && fit.zoom < 1 ? (
            <p
              className={`text-xs ${
                fit.overflows ? 'text-destructive' : 'text-muted-foreground'
              }`}
            >
              {fit.overflows
                ? isCustomizing
                  ? 'Too much for one page — cut some text.'
                  : 'Too much for one page — switch some parts off, use two columns, or print as many pages as needed.'
                : isCustomizing
                  ? `Shrunk to ${Math.round(fit.zoom * 100)}% to fit. Cut some text for bigger text.`
                  : `Shrunk to ${Math.round(fit.zoom * 100)}% to fit. Switch parts off or use two columns for bigger text.`}
            </p>
          ) : null}
        </SidebarSection>

        {isCustomizing ? (
          <SidebarSection icon={PenLine} title="Customize">
            <p className="text-sm text-muted-foreground">
              Type to change the page, or select text to bold, colour or
              highlight it.
            </p>
            <p className="text-sm text-muted-foreground">
              The settings are locked in. Edits aren&apos;t saved — leaving or
              reloading the page drops them.
            </p>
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
              {isEventOn('artists') && artists.length > 1 ? (
                <PrintArtistOrder artists={artists} onMove={moveArtist} />
              ) : null}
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
                extraFor={(part) => {
                  return part === 'lineChords' && songShown.lineChords ? (
                    <InstrumentPicker
                      value={instrument}
                      onChange={({ value }) => setInstrument(value)}
                    />
                  ) : null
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
                Locks in these settings and turns the sheet into a page you can
                type on and style. There&apos;s no going back to the settings,
                and edits aren&apos;t saved.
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
                <PrintEditor
                  widthPx={COLUMN_WIDTH_PX[columns]}
                  isEditable={isCustomizing}
                  buildKey={JSON.stringify({
                    eventShown,
                    artistOrder,
                    songShown,
                    instrument,
                    columns,
                    origin,
                    updatedAt: event.dataUpdatedAt,
                  })}
                  build={({ parseMarkdown, widthCh }) => {
                    return eventDoc({
                      cover:
                        isEventOn('cover') && header.url
                          ? {
                              url: header.url,
                              position: objectPosition(header.crop),
                            }
                          : null,
                      name: isEventOn('name') ? name : null,
                      details: isEventOn('details') ? details : null,
                      description: isEventOn('description')
                        ? description
                        : null,
                      artists: isEventOn('artists')
                        ? {
                            artists,
                            isPhotoShown: isEventOn('artistPhotos'),
                            isLinkShown: isEventOn('artistLinks'),
                          }
                        : null,
                      // TODO: a public event page, so the code works for
                      // people not signed in.
                      qrUrl:
                        isEventOn('qr') && origin
                          ? `${origin}/events/${eventId}`
                          : null,
                      columns,
                      songs: printed.map(({ id, song, capo }) => {
                        return songDoc({
                          song,
                          capo,
                          shown: songShown,
                          instrument,
                          songUrl: `${origin}/songs/${id}`,
                          level: 2,
                          widthCh,
                          parseMarkdown,
                        })
                      }),
                      parseMarkdown,
                    })
                  }}
                />
                {songs.length === 0 ? (
                  <p className="text-[#555] print:hidden">
                    No songs chosen for this event yet.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}

/** `items` in the order of `ids`; any not in it (added since) go last, as
 * they came. */
function inOrder<Item extends { id: string }>(args: {
  items: Item[]
  ids: string[] | null
}): Item[] {
  const { items, ids } = args
  if (!ids) return items
  const rank = (item: Item) => {
    const at = ids.indexOf(item.id)
    return at === -1 ? ids.length : at
  }
  return items.toSorted((a, b) => rank(a) - rank(b))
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
