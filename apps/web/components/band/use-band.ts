'use client'

import type { Band } from '@app/api'

import { trpc } from '@/lib/trpc'

/** The band the signed-in user works in, once loaded; `null` until then. */
export function useBand(): Band | null {
  const whoami = trpc.me.whoami.useQuery(undefined, { staleTime: 60_000 })
  return whoami.data?.band ?? null
}
