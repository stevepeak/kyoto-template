import type { Viewport } from 'next'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { AppShell } from '@/components/app-shell/app-shell'
import { SIDEBAR_COLLAPSED_COOKIE } from '@/components/app-shell/nav'
import { getAuth } from '@/lib/auth'
import { userHasBand } from '@/lib/band-access'
import { getDb } from '@/lib/db'
import { getSetupChecklist } from '@/lib/setup-checklist'
import { canUseWorkflows } from '@/lib/wf-access'

// The app is laid out to fit a phone's width, so pinching and the zoom-in on
// focusing a field only knock it out of place. (iOS ignores `userScalable`;
// the shell's `touch-action` stops pinching there.)
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

// Reads the session (and the 007 allowlist binding) per request.
export const dynamic = 'force-dynamic'

/**
 * The signed-in app: sidebar + main pane. The server read seeds the sidebar
 * so it doesn't flash in; the client session takes over after hydration.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const db = getDb()
  const session = await getAuth(db).api.getSession({ headers: await headers() })
  // Everything in the app belongs to a band: make or join one first.
  if (session && !(await userHasBand({ db, userId: session.user.id }))) {
    redirect('/onboarding')
  }
  const user = session?.user
    ? {
        name: session.user.name ?? null,
        email: session.user.email,
        image: session.user.image ?? null,
      }
    : null
  const isAdmin = canUseWorkflows(user?.email)
  const checklist = isAdmin ? getSetupChecklist() : []
  const cookieStore = await cookies()
  const initialCollapsed =
    cookieStore.get(SIDEBAR_COLLAPSED_COOKIE)?.value === 'true'

  return (
    <AppShell
      initialUser={user}
      isAdmin={isAdmin}
      setupProgress={
        isAdmin
          ? {
              done: checklist.filter((item) => item.done).length,
              total: checklist.length,
            }
          : null
      }
      isImpersonating={Boolean(session?.session.impersonatedBy)}
      initialCollapsed={initialCollapsed}
    >
      {children}
    </AppShell>
  )
}
