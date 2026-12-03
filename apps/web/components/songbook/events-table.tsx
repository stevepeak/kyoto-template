'use client'

import { CalendarDays } from 'lucide-react'
import { useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { sortEventsBySoonest } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

import { EventRow } from './event-row'

const FILTERS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All' },
] as const

type EventFilter = (typeof FILTERS)[number]['value']

/** The user's events, soonest first; click a row to choose its songs. */
export function EventsTable() {
  const events = trpc.events.list.useQuery()
  const [filter, setFilter] = useState<EventFilter>('all')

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

  const sorted = sortEventsBySoonest(events.data)
  const upcoming = filter === 'past' ? [] : sorted.upcoming
  const past = filter === 'upcoming' ? [] : sorted.past
  const counts: Record<EventFilter, number> = {
    upcoming: sorted.upcoming.length,
    past: sorted.past.length,
    all: events.data.length,
  }

  return (
    <div className="flex flex-col gap-4">
      {/* One pill like FilterSelect's: dashed on "All", tinted once filtered. */}
      <div
        role="group"
        aria-label="Show events"
        className={`inline-flex w-fit items-center gap-0.5 rounded-full border p-0.5 text-sm transition-colors sm:ml-auto ${
          filter === 'all'
            ? 'border-dashed border-input'
            : 'border-solid border-primary/40 bg-primary/5'
        }`}
      >
        {FILTERS.map((option) => {
          const isActive = filter === option.value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => setFilter(option.value)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none ${
                isActive
                  ? 'bg-muted font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {option.label}
              <span className="text-xs text-muted-foreground tabular-nums">
                {counts[option.value]}
              </span>
            </button>
          )
        })}
      </div>

      {upcoming.length === 0 && past.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          {filter === 'past' ? 'No past events.' : 'No upcoming events.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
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
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Ready
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {upcoming.map((event) => (
                <EventRow key={event.id} event={event} />
              ))}
              {/* Only "All" mixes both, so only it needs the divider. */}
              {upcoming.length > 0 && past.length > 0 ? (
                <tr className="bg-muted/50">
                  <th
                    scope="rowgroup"
                    colSpan={4}
                    className="px-4 py-2 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase"
                  >
                    Past events
                  </th>
                </tr>
              ) : null}
              {past.map((event) => (
                <EventRow key={event.id} event={event} isPast />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
