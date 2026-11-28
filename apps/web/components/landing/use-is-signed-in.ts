'use client'

import { useEffect, useState } from 'react'

import { authClient } from '@/lib/auth-client'

/**
 * Whether the visitor has a session, read in the browser so the homepage
 * doesn't load the auth stack on the server for every (mostly anonymous)
 * visit. `false` until known. Someone who has never signed in on this browser
 * has no last-login cookie, and for them the session isn't even asked for.
 */
export function useIsSignedIn(): boolean {
  const [isSignedIn, setIsSignedIn] = useState(false)

  useEffect(() => {
    if (authClient.getLastUsedLoginMethod() === null) return
    let cancelled = false
    async function readSession() {
      const { data } = await authClient.getSession()
      if (!cancelled) setIsSignedIn(Boolean(data))
    }
    void readSession()
    return () => {
      cancelled = true
    }
  }, [])

  return isSignedIn
}
