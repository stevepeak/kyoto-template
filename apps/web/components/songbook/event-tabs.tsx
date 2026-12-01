'use client'

import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

export type EventTab = 'songs' | 'attendees' | 'marketing'

type EventTabsProps = {
  readonly eventId: string
  readonly songCount: number
  readonly value: EventTab
  readonly onChange: (tab: EventTab) => void
}

/** "Songs 12 | Attendees 5 | Marketing" over the lower half of the event editor. */
export function EventTabs({
  eventId,
  songCount,
  value,
  onChange,
}: EventTabsProps): ReactElement {
  const event = trpc.events.get.useQuery({ id: eventId })
  const attendeeCount = (event.data?.rsvps ?? []).reduce(
    (sum, rsvp) => sum + rsvp.guests,
    0,
  )
  const tabs = [
    { value: 'songs', label: 'Songs', count: songCount },
    { value: 'attendees', label: 'Attendees', count: attendeeCount },
    { value: 'marketing', label: 'Marketing', count: null },
  ] as const

  return (
    <div role="tablist" className="flex gap-4 border-b border-border text-sm">
      {tabs.map((tab) => {
        const isActive = tab.value === value
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-0.5 pb-2 font-medium ${
              isActive
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            {tab.count === null ? null : (
              <span className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
