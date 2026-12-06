import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'

import { RichTextDemo } from '@/components/rich-text/rich-text-demo'
import { ShareLinks } from '@/components/share/share-links'
import { getAuth } from '@/lib/auth'
import { resourceUrl } from '@/lib/mcp-resources'

// Title, description and social cards come from the root layout.
export const metadata: Metadata = { alternates: { canonical: '/' } }

export default async function HomePage() {
  const session = await getAuth().api.getSession({ headers: await headers() })

  return (
    <main className="flex min-h-screen flex-col items-center p-8">
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <svg
          viewBox="0 0 64 64"
          className="text-muted-foreground size-24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="6" y="6" width="22" height="30" rx="3" />
          <rect x="36" y="6" width="22" height="16" rx="3" />
          <rect x="6" y="42" width="22" height="16" rx="3" />
          <rect x="36" y="28" width="22" height="30" rx="3" />
        </svg>
        {/* TODO: demo of the rich-text editor — replace with your landing content. */}
        <RichTextDemo />
        {session ? null : (
          <Link
            href="/login"
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Sign in
          </Link>
        )}
      </div>
      {/* Signed-in users share from the account menu instead. */}
      {session ? null : (
        <footer className="pt-8">
          <ShareLinks url={resourceUrl('/')} />
        </footer>
      )}
    </main>
  )
}
