'use client'

import { Users } from 'lucide-react'
import Link from 'next/link'
import type { ReactElement } from 'react'

import { EmptyState } from '@/components/states'
import { trpc } from '@/lib/trpc'

type EventRsvpsProps = {
  readonly eventId: string
}

/** Who said they're coming, from the public page; each is in your fans. */
export function EventRsvps({ eventId }: EventRsvpsProps): ReactElement {
  const event = trpc.events.get.useQuery({ id: eventId })
  const rsvps = event.data?.rsvps ?? []
  if (rsvps.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No one has RSVP'd yet"
        description="People who RSVP on the public page show up here."
      />
    )
  }
  const total = rsvps.reduce((sum, rsvp) => sum + rsvp.guests, 0)

  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Users className="h-4 w-4" aria-hidden="true" />
        {total} going
        <Link href="/fans" className="ml-auto text-xs hover:text-foreground">
          All fans
        </Link>
      </h2>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {rsvps.map((rsvp) => {
          const contact = [rsvp.email, rsvp.phone].filter(Boolean).join(' · ')
          return (
            <li
              key={rsvp.fanId}
              className="flex items-center gap-3 px-4 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">
                  {rsvp.name ?? rsvp.email ?? rsvp.phone}
                </p>
                {rsvp.name && contact ? (
                  <p className="truncate text-sm text-muted-foreground">
                    {contact}
                  </p>
                ) : null}
              </div>
              {rsvp.guests > 1 ? (
                <span className="text-sm text-muted-foreground tabular-nums">
                  +{rsvp.guests - 1}
                </span>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
