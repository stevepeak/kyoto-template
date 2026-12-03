'use client'

import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

export type EventTab = 'songs' | 'attendees' | 'todos'

type EventTabsProps = {
  readonly eventId: string
  readonly songCount: number
  readonly value: EventTab
  readonly onChange: (tab: EventTab) => void
}

/** "Songs 12 | Attendees 5 | To-do 3/7" over the lower half of the event editor. */
export function EventTabs({
  eventId,
  songCount,
  value,
  onChange,
}: EventTabsProps): ReactElement {
  const event = trpc.events.get.useQuery({ id: eventId })
  const todos = trpc.eventTodos.list.useQuery({ eventId })
  const todoCount = todos.data
    ? `${todos.data.filter((todo) => todo.isDone).length}/${todos.data.length}`
    : null
  const attendeeCount = (event.data?.rsvps ?? []).reduce(
    (sum, rsvp) => sum + rsvp.guests,
    0,
  )
  const tabs = [
    { value: 'songs', label: 'Songs', count: songCount },
    { value: 'attendees', label: 'Attendees', count: attendeeCount },
    { value: 'todos', label: 'To-do', count: todoCount },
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
