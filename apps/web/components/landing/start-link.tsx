'use client'

import Link from 'next/link'

import { useIsSignedIn } from './use-is-signed-in'

type StartLinkProps = { className: string }

/** The main call to action: sign-up for visitors, the app for members. */
export function StartLink({ className }: StartLinkProps) {
  const isSignedIn = useIsSignedIn()
  return (
    <Link href={isSignedIn ? '/songs' : '/login'} className={className}>
      {isSignedIn ? 'Open app' : 'Start your book'}
    </Link>
  )
}
