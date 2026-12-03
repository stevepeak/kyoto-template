'use client'

import type { AppRouter } from '@app/api'
import type { inferRouterOutputs } from '@trpc/server'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { formatEventDate } from '@/lib/songbook/format-date'

import { ProgressRing } from './progress-ring'

type EventListItem = inferRouterOutputs<AppRouter>['events']['list'][number]

type EventRowProps = {
  readonly event: EventListItem
  readonly isPast?: boolean
}

/** One event's row; a past one is dimmed and marked "Past". */
export function EventRow({ event, isPast = false }: EventRowProps) {
  const router = useRouter()
  return (
    <tr
      onClick={() => router.push(`/events/${event.id}`)}
      className={`cursor-pointer hover:bg-muted/50 ${
        isPast ? 'opacity-60 hover:opacity-100' : ''
      }`}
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
        {isPast ? (
          <span className="ml-2 rounded-full border border-border px-2 py-0.5 text-xs">
            Past
          </span>
        ) : null}
      </td>
      <td className="px-4 py-3.5 text-right text-muted-foreground tabular-nums">
        {event.songCount}
      </td>
      <td className="px-4 py-3.5">
        {event.todoCount === 0 ? null : (
          <span className="flex justify-end">
            <ProgressRing done={event.todoDoneCount} total={event.todoCount} />
          </span>
        )}
      </td>
    </tr>
  )
}
