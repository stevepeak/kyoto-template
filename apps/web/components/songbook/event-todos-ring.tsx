'use client'

import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

import { ProgressRing } from './progress-ring'

type EventTodosRingProps = {
  readonly eventId: string
  /** Opens the checklist. */
  readonly onClick: () => void
}

/** How much of the event's checklist is done, beside its name. */
export function EventTodosRing({
  eventId,
  onClick,
}: EventTodosRingProps): ReactElement | null {
  const todos = trpc.eventTodos.list.useQuery({ eventId })
  if (!todos.data || todos.data.length === 0) return null
  const done = todos.data.filter((todo) => todo.isDone).length

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`To-do: ${done} of ${todos.data.length} done`}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground"
    >
      <ProgressRing done={done} total={todos.data.length} size={18} />
      {Math.round((done / todos.data.length) * 100)}%
    </button>
  )
}
