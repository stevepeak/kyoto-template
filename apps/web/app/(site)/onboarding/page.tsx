import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { getAuth } from '@/lib/auth'
import { readOnboarding } from '@/lib/band-access'
import { personalBand } from '@/lib/band-host'
import { getDb } from '@/lib/db'

import { StartBandButton } from './start-band-button'

export const metadata: Metadata = {
  title: 'Join a band',
  robots: { index: false },
}

export const dynamic = 'force-dynamic'

/**
 * Where a new account lands. With no invites, it gets "{Name}'s band" under a
 * placeholder handle (renamed later in Settings → Band) and goes straight to
 * the app; with invites, it picks one or starts its own. Members of a band go
 * straight to the app.
 */
export default async function OnboardingPage() {
  const db = getDb()
  const auth = getAuth(db)
  const requestHeaders = await headers()
  const session = await auth.api.getSession({ headers: requestHeaders })
  if (!session) redirect('/login?redirectTo=/onboarding')
  const { hasBand, invites } = await readOnboarding({ db, user: session.user })
  if (hasBand) redirect('/songs')

  const band = personalBand({
    name: session.user.name,
    email: session.user.email,
  })
  if (invites.length === 0) {
    // Also makes it the session's active band.
    await auth.api.createOrganization({
      body: { name: band.name, slug: band.handle },
      headers: requestHeaders,
    })
    redirect('/songs')
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="flex w-full max-w-sm flex-col gap-6 rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">You&apos;re invited</h1>
          <p className="text-sm text-muted-foreground">
            Your songs, events, artists and fans live under a band. Join one
            you&apos;re invited to, or start your own.
          </p>
        </div>
        <ul className="flex flex-col gap-2">
          {invites.map((invite) => (
            <li key={invite.id}>
              <Link
                href={`/invite/${invite.id}`}
                className="block rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
              >
                Join <strong>{invite.bandName}</strong>
              </Link>
            </li>
          ))}
        </ul>
        <StartBandButton name={band.name} handle={band.handle} />
      </div>
    </main>
  )
}
