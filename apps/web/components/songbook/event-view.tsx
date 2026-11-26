'use client'

import { ArrowDown, ArrowUp, Music, Printer, X } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'

import { inputClass, primaryButtonClass } from '@/components/settings/styles'
import { EmptyState, LoadingState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { DeleteEventButton } from './delete-event-button'

const iconButtonClass =
  'rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30'

interface EventViewProps {
  eventId: string
}

/** One event: choose and order its songs, then open the printable sheet. */
export function EventView({ eventId }: EventViewProps) {
  const utils = trpc.useUtils()
  const event = trpc.events.get.useQuery({ id: eventId }, { retry: false })
  const library = trpc.songs.list.useQuery()
  const setSongs = trpc.events.setSongs.useMutation({
    onSuccess: () => utils.events.invalidate(),
    onError: () => toast.error('Could not update the songs — try again.'),
  })

  if (event.isLoading) return <LoadingState variant="block" />
  if (!event.data) return <EmptyState title="Event not found" />
  const { name, date, songs } = event.data
  const songIds = songs.map((song) => song.id)
  const available = (library.data ?? []).filter(
    (song) => !songIds.includes(song.id),
  )

  const save = (next: string[]) => {
    setSongs.mutate({ id: eventId, songIds: next })
  }
  const move = (index: number, by: -1 | 1) => {
    const next = [...songIds]
    const [moved] = next.splice(index, 1)
    next.splice(index + by, 0, moved)
    save(next)
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            {name}
          </h1>
          <p className="mt-1 text-muted-foreground">
            {date ? formatEventDate(date) : 'No date'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/events/${eventId}/sheet`}
            className={primaryButtonClass}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Printable sheet
          </Link>
          <DeleteEventButton eventId={eventId} />
        </div>
      </header>

      {songs.length === 0 ? (
        <EmptyState
          icon={Music}
          title="No songs chosen yet"
          description="Pick songs below in the order you'll sing them."
        />
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {songs.map((song, index) => (
            <li key={song.id} className="flex items-center gap-3 px-4 py-2.5">
              <span className="w-5 text-sm text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <Link
                  href={`/songs/${song.id}`}
                  className="font-medium text-foreground hover:underline"
                >
                  {song.title}
                </Link>
                {song.artist ? (
                  <span className="ml-2 text-sm text-muted-foreground">
                    {song.artist}
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                disabled={index === 0 || setSongs.isPending}
                onClick={() => move(index, -1)}
                aria-label={`Move ${song.title} up`}
                className={iconButtonClass}
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={index === songs.length - 1 || setSongs.isPending}
                onClick={() => move(index, 1)}
                aria-label={`Move ${song.title} down`}
                className={iconButtonClass}
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={setSongs.isPending}
                onClick={() => save(songIds.filter((id) => id !== song.id))}
                aria-label={`Remove ${song.title}`}
                className={iconButtonClass}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}

      {library.data?.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Your songbook is empty —{' '}
          <Link href="/songs/new" className="text-primary hover:underline">
            add a song
          </Link>{' '}
          first.
        </p>
      ) : (
        <select
          value=""
          disabled={available.length === 0 || setSongs.isPending}
          onChange={(e) => save([...songIds, e.target.value])}
          aria-label="Add a song"
          className={`${inputClass} sm:w-72`}
        >
          <option value="">
            {available.length === 0 ? 'Every song is chosen' : 'Add a song…'}
          </option>
          {available.map((song) => (
            <option key={song.id} value={song.id}>
              {song.title}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
