'use client'

import { useRouter } from 'next/navigation'
import { type ReactElement, useState } from 'react'

import { primaryButtonClass } from '@/components/settings/styles'
import { authClient } from '@/lib/auth-client'

type StartBandButtonProps = {
  readonly name: string
  readonly handle: string
}

/** Starts the user's own band instead of joining one they're invited to. */
export function StartBandButton(args: StartBandButtonProps): ReactElement {
  const router = useRouter()
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start(): Promise<void> {
    setIsSaving(true)
    setError(null)
    // Creating a band also makes it the session's active band.
    const { error } = await authClient.organization.create({
      name: args.name,
      slug: args.handle,
    })
    if (error) {
      setError(error.message || 'Could not create the band')
      setIsSaving(false)
      return
    }
    router.push('/songs')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={start}
        disabled={isSaving}
        className={primaryButtonClass}
      >
        {isSaving ? 'Starting…' : `Start ${args.name} instead`}
      </button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
