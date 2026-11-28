'use client'

import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ImagePlus,
  Music,
  X,
} from 'lucide-react'
import Link from 'next/link'
import {
  type ReactElement,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { PublicEventPreview } from '@/components/public-event/public-event-preview'
import { EmptyState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { ChangeList } from './change-list'
import { EventActionsMenu } from './event-actions-menu'
import { EventArtists } from './event-artists'
import { EventDescription } from './event-description'
import { EventIconPicker } from './event-icon-picker'
import { EventLinks } from './event-links'
import { EventRsvps } from './event-rsvps'
import { EventShareMenu } from './event-share-menu'
import { EventSongNote } from './event-song-note'
import { type EventTab, EventTabs } from './event-tabs'
import { ItemPicker } from './item-picker'
import { SaveStatus } from './save-status'
import { SlidingToggle } from './sliding-toggle'
import { type EventDoc, useEventAutosave } from './use-event-autosave'
import { useImageUpload } from './use-image-upload'
import {
  type ChangeOptions,
  UNDO_HISTORY_ATTR,
  useUndoHistory,
} from './use-undo-history'

const NAME_MAX = 200

const VIEW_AS = [
  { value: 'edit', label: 'Edit' },
  { value: 'public', label: 'Public' },
] as const

const iconButtonClass =
  'rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30'

/** A borderless field in the line under the title. */
const detailClass =
  'rounded-md bg-transparent px-1.5 py-0.5 text-muted-foreground outline-none placeholder:text-muted-foreground/50 hover:bg-muted/60 focus:bg-muted focus:text-foreground'

const undoable = { [UNDO_HISTORY_ATTR]: '' }

/** "Add icon" / "Add cover", and the buttons over the cover. */
const pageButtonClass =
  'inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50'
const coverButtonClass =
  'rounded-md bg-background/85 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur hover:bg-background disabled:opacity-50'

type SongInfo = { id: string; title: string; artist: string | null }
type ArtistInfo = { id: string; name: string; photoUrl: string | null }

type EventEditorProps = {
  readonly eventId: string
  readonly initial: EventDoc
  /** The banner image, saved apart from the rest of the page. */
  readonly initialCoverUrl: string | null
  /** Every song that can be chosen, and those already chosen. */
  readonly library: readonly SongInfo[]
  /** `null` while the library loads. */
  readonly isLibraryEmpty: boolean | null
  /** Every artist that can be booked, and those already booked. */
  readonly artistLibrary: readonly ArtistInfo[]
  /** `null` while the artists load. */
  readonly isArtistLibraryEmpty: boolean | null
}

/** Why the name can't be saved, or null if it can. */
function nameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the event a name.'
  if (trimmed.length > NAME_MAX) {
    return `Keep the name under ${NAME_MAX} characters.`
  }
  return null
}

/**
 * One event, edited in place, Notion-style: a cover image and emoji, its
 * name, date, links, description and songs (in order, each with a note). Every edit saves itself and can be undone with Cmd+Z.
 */
export function EventEditor({
  eventId,
  initial,
  initialCoverUrl,
  library,
  isLibraryEmpty,
  artistLibrary,
  isArtistLibraryEmpty,
}: EventEditorProps): ReactElement {
  const utils = trpc.useUtils()
  const cover = useImageUpload({
    endpoint: `/api/events/${eventId}/cover`,
    initialUrl: initialCoverUrl,
    noun: 'cover',
    onChange: () => {
      return Promise.all([
        utils.events.invalidate(),
        utils.publicEvents.invalidate(),
      ])
    },
  })
  const {
    state: doc,
    change,
    changes,
  } = useUndoHistory({
    initial: () => initial,
  })
  const set = (patch: Partial<EventDoc>, options: ChangeOptions) => {
    change((d) => ({ ...d, ...patch }), options)
  }
  const setSongs = (
    update: (songs: EventDoc['songs']) => EventDoc['songs'],
    options: ChangeOptions,
  ) => {
    change((d) => ({ ...d, songs: update(d.songs) }), options)
  }
  // Swaps the editor for the public page, as visitors see it.
  const [isPreview, setIsPreview] = useState(false)
  const [tab, setTab] = useState<EventTab>('songs')
  const formId = useId()
  const problem = nameProblem(doc.name)
  const { isDirty, hasFailed, saveNow } = useEventAutosave({
    eventId,
    doc,
    problem,
  })

  // contentEditable is uncontrolled: React renders the starting name once and
  // the DOM owns the text after that.
  const [initialName] = useState(doc.name)
  const nameRef = useRef<HTMLHeadingElement>(null)
  // An undo or redo can change the name under the DOM; copy it back in.
  useLayoutEffect(() => {
    const name = nameRef.current
    if (name && name.textContent !== doc.name) name.textContent = doc.name
  }, [doc.name])

  const songsById = new Map(library.map((song) => [song.id, song]))
  const chosen = new Set(doc.songs.map((song) => song.songId))
  const available = library.filter((song) => !chosen.has(song.id))
  const titleOf = (songId: string) => {
    return songsById.get(songId)?.title ?? 'Unknown song'
  }

  const move = (index: number, by: -1 | 1) => {
    setSongs(
      (songs) => {
        const next = [...songs]
        const [moved] = next.splice(index, 1)
        next.splice(index + by, 0, moved)
        return next
      },
      {
        label: `Moved ${titleOf(doc.songs[index].songId)} ${by < 0 ? 'up' : 'down'}`,
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page bar, as on the song page: sticks to the top of the scrolling
          pane, spanning `main`'s padding edge to edge. */}
      <div className="sticky top-0 z-10 -mx-4 -mt-6 flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6 md:-mx-8 md:-mt-10 md:px-8">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 rounded-md px-1 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Events
        </Link>
        <span className="text-muted-foreground/50" aria-hidden="true">
          /
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {doc.name.trim() || 'Untitled event'}
        </span>
        <div className="flex items-center gap-2">
          <ChangeList changes={changes} />
          <SaveStatus
            form={formId}
            isDirty={isDirty}
            problem={problem}
            hasFailed={hasFailed}
          />
          <EventShareMenu
            eventId={eventId}
            values={doc}
            coverUrl={cover.url}
            onChange={set}
          />
          <SlidingToggle
            label="View as"
            options={VIEW_AS}
            value={isPreview ? 'public' : 'edit'}
            onChange={(view) => setIsPreview(view === 'public')}
          />
          <EventActionsMenu eventId={eventId} />
        </div>
      </div>

      {isPreview ? <PublicEventPreview eventId={eventId} /> : null}
      {/* Hidden, not unmounted, so the editor keeps its place and text.
          The preview sits outside it: its RSVP form can't nest in this one. */}
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault()
          saveNow()
        }}
        className={isPreview ? 'hidden' : 'contents'}
      >
        {cover.url ? (
          <div className="group/cover relative -mx-4 -mt-6 h-48 bg-muted sm:-mx-6 md:-mx-8 md:h-56">
            <img
              src={cover.url}
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute right-4 bottom-3 flex gap-1.5 group-focus-within/cover:opacity-100 group-hover/cover:opacity-100 md:opacity-0">
              <button
                type="button"
                disabled={cover.isPending}
                onClick={cover.pick}
                className={coverButtonClass}
              >
                Change cover
              </button>
              <button
                type="button"
                disabled={cover.isPending}
                onClick={() => void cover.remove()}
                className={coverButtonClass}
              >
                Remove
              </button>
            </div>
          </div>
        ) : null}

        <header className="group/header flex flex-col gap-2">
          {doc.icon ? (
            // Over the cover's bottom edge, as in Notion.
            <div className={cover.url ? 'relative -mt-14' : undefined}>
              <EventIconPicker
                icon={doc.icon}
                onChange={({ icon }) => {
                  set(
                    { icon },
                    { label: icon ? 'Changed the icon' : 'Removed the icon' },
                  )
                }}
              />
            </div>
          ) : null}
          {!doc.icon || !cover.url ? (
            // Shown on hover (always on touch screens), as in Notion.
            <div className="-mx-1.5 flex flex-wrap gap-1 group-focus-within/header:opacity-100 group-hover/header:opacity-100 md:opacity-0">
              {doc.icon ? null : (
                <EventIconPicker
                  icon={null}
                  onChange={({ icon }) => {
                    set({ icon }, { label: 'Added an icon' })
                  }}
                />
              )}
              {cover.url ? null : (
                <button
                  type="button"
                  disabled={cover.isPending}
                  onClick={cover.pick}
                  className={pageButtonClass}
                >
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  {cover.isPending ? 'Uploading…' : 'Add cover'}
                </button>
              )}
            </div>
          ) : null}
          <h1
            ref={nameRef}
            contentEditable="plaintext-only"
            suppressContentEditableWarning
            role="textbox"
            {...undoable}
            aria-label="Event name"
            data-placeholder="Untitled event"
            onInput={(e) => {
              set(
                { name: e.currentTarget.textContent ?? '' },
                { label: 'Edited the name', group: 'name' },
              )
            }}
            onKeyDown={(e) => {
              // Single line: Enter is done.
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
            className="text-3xl font-semibold tracking-tight text-foreground outline-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
          >
            {initialName}
          </h1>
          <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 text-sm">
            <input
              type="date"
              value={doc.date ?? ''}
              onChange={(e) => {
                const date = e.target.value || null
                set(
                  { date },
                  {
                    label: date ? 'Changed the date' : 'Cleared the date',
                    group: 'date',
                  },
                )
              }}
              {...undoable}
              aria-label="Date"
              // Chrome's calendar icon sits at the end; move it to the start.
              className={`${detailClass} [&::-webkit-calendar-picker-indicator]:order-first [&::-webkit-calendar-picker-indicator]:ml-0 [&::-webkit-calendar-picker-indicator]:mr-1.5`}
            />
            <span className="text-muted-foreground/50" aria-hidden="true">
              ·
            </span>
            <input
              value={doc.time ?? ''}
              onChange={(e) => {
                set(
                  { time: e.target.value || null },
                  { label: 'Edited the time', group: 'time' },
                )
              }}
              {...undoable}
              maxLength={50}
              placeholder="Add a time"
              aria-label="Time"
              className={`${detailClass} field-sizing-content`}
            />
            <span className="text-muted-foreground/50" aria-hidden="true">
              ·
            </span>
            <input
              value={doc.location ?? ''}
              onChange={(e) => {
                set(
                  { location: e.target.value || null },
                  { label: 'Edited the location', group: 'location' },
                )
              }}
              {...undoable}
              maxLength={200}
              placeholder="Add a location"
              aria-label="Location"
              className={`${detailClass} field-sizing-content`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <EventLinks
              values={doc}
              onChange={(patch, label) => set(patch, { label })}
            />
          </div>
        </header>

        <EventArtists
          artistIds={doc.artistIds}
          library={artistLibrary}
          isLibraryEmpty={isArtistLibraryEmpty}
          onAdd={({ artistId, name }) => {
            set(
              { artistIds: [...doc.artistIds, artistId] },
              { label: `Booked ${name}` },
            )
          }}
          onRemove={({ artistId, name }) => {
            set(
              { artistIds: doc.artistIds.filter((id) => id !== artistId) },
              { label: `Removed ${name}` },
            )
          }}
        />

        <EventDescription
          value={doc.description}
          onChange={({ value }) => {
            set(
              { description: value },
              { label: 'Edited the description', group: 'description' },
            )
          }}
        />

        <EventTabs
          eventId={eventId}
          songCount={doc.songs.length}
          value={tab}
          onChange={setTab}
        />

        {tab === 'attendees' ? <EventRsvps eventId={eventId} /> : null}

        {tab !== 'songs' ? null : isLibraryEmpty ? (
          <p className="text-center text-sm text-muted-foreground">
            Your songbook is empty —{' '}
            <Link href="/songs" className="text-primary hover:underline">
              add a song
            </Link>{' '}
            first.
          </p>
        ) : (
          <ItemPicker
            items={available.map((song) => ({
              id: song.id,
              title: song.title,
              subtitle: song.artist,
            }))}
            noun={{ one: 'song', many: 'songs' }}
            onPick={({ id: songId }) => {
              setSongs((songs) => [...songs, { songId, note: '' }], {
                label: `Added ${titleOf(songId)}`,
              })
            }}
            className="w-full self-center sm:w-80"
          />
        )}

        {tab !== 'songs' ? null : doc.songs.length === 0 ? (
          <EmptyState
            icon={Music}
            title="No songs chosen yet"
            description="Pick songs above in the order you'll sing them."
          />
        ) : (
          <ol className="divide-y divide-border rounded-lg border border-border">
            {doc.songs.map(({ songId, note }, index) => {
              const song = songsById.get(songId)
              const title = titleOf(songId)
              return (
                <li key={songId} className="flex items-start gap-3 px-4 py-2.5">
                  <span className="w-5 pt-0.5 text-sm text-muted-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/songs/${songId}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {title}
                    </Link>
                    {song?.artist ? (
                      <span className="ml-2 text-sm text-muted-foreground">
                        {song.artist}
                      </span>
                    ) : null}
                    <EventSongNote
                      songTitle={title}
                      note={note}
                      onChange={(next) => {
                        setSongs(
                          (songs) => {
                            return songs.map((s) => {
                              return s.songId === songId
                                ? { ...s, note: next }
                                : s
                            })
                          },
                          {
                            label: `Edited the note on ${title}`,
                            group: `note:${songId}`,
                          },
                        )
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move ${title} up`}
                    className={iconButtonClass}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === doc.songs.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move ${title} down`}
                    className={iconButtonClass}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSongs(
                        (songs) => songs.filter((s) => s.songId !== songId),
                        { label: `Removed ${title}` },
                      )
                    }}
                    aria-label={`Remove ${title}`}
                    className={iconButtonClass}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </form>
    </div>
  )
}
