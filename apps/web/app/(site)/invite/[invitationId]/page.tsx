import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { getAuth } from '@/lib/auth'

import { InviteResponse } from './invite-response'

export const metadata: Metadata = {
  title: 'Band invite',
  robots: { index: false },
}

export const dynamic = 'force-dynamic'

type PageProps = { params: Promise<{ invitationId: string }> }

/** Where a band invite email links. Signing in (or up) comes first. */
export default async function InvitePage({ params }: PageProps) {
  const { invitationId } = await params
  const path = `/invite/${invitationId}`
  const session = await getAuth().api.getSession({ headers: await headers() })
  if (!session) redirect(`/login?redirectTo=${encodeURIComponent(path)}`)

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="flex w-full max-w-sm flex-col gap-4 rounded-lg border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Band invite</h1>
        <InviteResponse invitationId={invitationId} />
      </div>
    </main>
  )
}
