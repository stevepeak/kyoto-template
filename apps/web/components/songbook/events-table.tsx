'use client'

import { CalendarDays } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { EmptyState, LoadingState } from '@/components/states'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

/** The user's events; click a row to choose its songs. */
export function EventsTable() {
  const router = useRouter()
  const events = trpc.events.list.useQuery()

  if (events.isLoading) return <LoadingState variant="block" />
  if (!events.data || events.data.length === 0) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No events yet"
        description="Create one above, choose its songs, then print a lyric sheet for everyone coming."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <th scope="col" className="px-4 py-3 font-medium">
              Event
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Date
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Songs
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {events.data.map((event) => (
            <tr
              key={event.id}
              onClick={() => router.push(`/events/${event.id}`)}
              className="cursor-pointer hover:bg-muted/50"
            >
              <td className="px-4 py-3.5">
                <Link
                  href={`/events/${event.id}`}
                  className="font-medium text-foreground hover:underline"
                >
                  {event.name}
                </Link>
              </td>
              <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                {event.date ? formatEventDate(event.date) : 'No date'}
              </td>
              <td className="px-4 py-3.5 text-right text-muted-foreground tabular-nums">
                {event.songCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
