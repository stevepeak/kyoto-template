'use client'

import { useRouter } from 'next/navigation'
import { type ReactElement, useEffect, useState } from 'react'
import { z } from 'zod'

import {
  primaryButtonClass,
  secondaryButtonClass,
} from '@/components/settings/styles'
import { authClient } from '@/lib/auth-client'

/** What the page shows of `getInvitation` (typed loosely by the client). */
const inviteSchema = z.object({
  organizationId: z.string(),
  organizationName: z.string(),
  inviterEmail: z.string(),
})
type Invite = z.infer<typeof inviteSchema>

type InviteResponseProps = {
  readonly invitationId: string
}

/** Accept or decline one band invite, as the invited (signed-in) address. */
export function InviteResponse({
  invitationId,
}: InviteResponseProps): ReactElement {
  const router = useRouter()
  const [invite, setInvite] = useState<Invite | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)

  useEffect(() => {
    void authClient.organization
      .getInvitation({ query: { id: invitationId } })
      .then(({ data, error }) => {
        if (error || !data) {
          setError(
            error?.message ||
              'This invite is no longer open, or is for another email address.',
          )
          return
        }
        setInvite(inviteSchema.parse(data))
      })
  }, [invitationId])

  async function accept(): Promise<void> {
    if (!invite) return
    setIsBusy(true)
    const { error } = await authClient.organization.acceptInvitation({
      invitationId,
    })
    if (error) {
      setError(error.message || 'Could not join the band')
      setIsBusy(false)
      return
    }
    await authClient.organization.setActive({
      organizationId: invite.organizationId,
    })
    router.push('/songs')
    router.refresh()
  }

  async function decline(): Promise<void> {
    setIsBusy(true)
    await authClient.organization.rejectInvitation({ invitationId })
    router.push('/onboarding')
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!invite) return <p className="text-sm text-muted-foreground">Loading…</p>
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {invite.inviterEmail} invited you to join{' '}
        <strong>{invite.organizationName}</strong> — its songs, events, artists
        and fans.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={accept}
          disabled={isBusy}
          className={primaryButtonClass}
        >
          Join {invite.organizationName}
        </button>
        <button
          type="button"
          onClick={decline}
          disabled={isBusy}
          className={secondaryButtonClass}
        >
          Decline
        </button>
      </div>
    </div>
  )
}
