'use client'

import Link from 'next/link'

import { useIsSignedIn } from './use-is-signed-in'

/** "Sign in" in the homepage header; gone once the visitor is signed in. */
export function SignInLink() {
  const isSignedIn = useIsSignedIn()
  if (isSignedIn) return null
  return (
    <Link
      href="/login"
      className="hover:text-primary inline-flex min-h-11 items-center px-4 font-medium"
    >
      Sign in
    </Link>
  )
}
