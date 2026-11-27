'use client'

import { useCallback, useEffect, useState } from 'react'
import { z } from 'zod'

import { authClient } from '@/lib/auth-client'

import { useBand } from './use-band'

/** What Settings → Band reads of `getFullOrganization` (typed `any` by the client). */
const fullBandSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  members: z.array(
    z.object({
      id: z.string(),
      userId: z.string(),
      role: z.string(),
      user: z.object({ name: z.string().nullable(), email: z.string() }),
    }),
  ),
  invitations: z.array(
    z.object({ id: z.string(), email: z.string(), status: z.string() }),
  ),
})
export type FullBand = z.infer<typeof fullBandSchema>

/**
 * The signed-in user's band with its members and invites — what Settings →
 * Band shows. `reload` after changing any of it.
 */
export function useFullBand(): {
  band: FullBand | null
  reload: () => Promise<void>
} {
  const current = useBand()
  const [band, setBand] = useState<FullBand | null>(null)
  const bandId = current?.id ?? null

  const reload = useCallback(async () => {
    if (!bandId) return
    const { data } = await authClient.organization.getFullOrganization({
      query: { organizationId: bandId },
    })
    setBand(data ? fullBandSchema.parse(data) : null)
  }, [bandId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void reload()
  }, [reload])

  return { band, reload }
}
