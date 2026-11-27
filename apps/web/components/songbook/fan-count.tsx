'use client'

import type { ReactElement } from 'react'

import { trpc } from '@/lib/trpc'

/** How many fans are on the list; shares the table's query. */
export function FanCount(): ReactElement | null {
  const fans = trpc.fans.list.useQuery()
  if (!fans.data) return null
  return (
    <span className="ml-2 text-base font-normal text-muted-foreground tabular-nums">
      {fans.data.length}
    </span>
  )
}
