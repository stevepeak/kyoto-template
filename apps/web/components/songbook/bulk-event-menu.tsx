'use client'

import { Command } from 'cmdk'
import { CalendarPlus, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { toast } from 'sonner'

import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { MenuButton } from './menu-button'

type BulkEventMenuProps = {
  readonly songIds: readonly string[]
}

/** "Add to event": pick an event and the selected songs join the end of its
 * list. */
export function BulkEventMenu({ songIds }: BulkEventMenuProps): ReactNode {
  const router = useRouter()
  const utils = trpc.useUtils()
  const events = trpc.events.list.useQuery()
  const addSongs = trpc.events.addSongs.useMutation({
    onSuccess: (result, input) => {
      void utils.events.invalidate()
      const event = events.data?.find((e) => e.id === input.id)
      toast.success(
        result.added === 0
          ? `Already on ${event?.name ?? 'the event'}`
          : `Added ${result.added} ${result.added === 1 ? 'song' : 'songs'} to ${event?.name ?? 'the event'}`,
        {
          action: {
            label: 'Open',
            onClick: () => router.push(`/events/${input.id}`),
          },
        },
      )
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <MenuButton
      disabled={addSongs.isPending}
      label={
        <>
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          Add to event
        </>
      }
    >
      {({ close }) => (
        <Command label="Events" loop>
          <div className="flex items-center gap-2 border-b border-border px-2">
            <Search
              className="h-4 w-4 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
            <Command.Input
              autoFocus
              placeholder="Search events…"
              className="h-9 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Command.List className="max-h-64 overflow-y-auto p-1">
            <Command.Empty className="px-2 py-4 text-center text-xs text-muted-foreground">
              {events.isLoading ? (
                'Loading…'
              ) : (
                <>
                  No events.{' '}
                  <Link href="/events" className="text-primary underline">
                    Create one
                  </Link>
                </>
              )}
            </Command.Empty>
            {(events.data ?? []).map((event) => (
              <Command.Item
                key={event.id}
                value={event.id}
                keywords={[event.name, event.location ?? '']}
                onSelect={() => {
                  addSongs.mutate({ id: event.id, songIds: [...songIds] })
                  close()
                }}
                className="flex cursor-pointer flex-col items-start rounded px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
              >
                <span className="w-full truncate text-foreground">
                  {event.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {event.date ? formatEventDate(event.date) : 'No date'} ·{' '}
                  {event.songCount} {event.songCount === 1 ? 'song' : 'songs'}
                </span>
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      )}
    </MenuButton>
  )
}
