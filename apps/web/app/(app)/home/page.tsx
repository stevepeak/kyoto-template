import { Globe } from 'lucide-react'
import type { Metadata } from 'next'

import { EmptyState } from '@/components/states'

export const metadata: Metadata = { title: 'Home' }

/**
 * The app's home: your band's website, once it's built.
 * TODO: preview and edit the band site (`/b/<handle>`) here.
 */
export default function AppHomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Home
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your band&apos;s website.
        </p>
      </header>
      <EmptyState
        icon={Globe}
        title="Coming soon"
        description="Your band's website will show here: upcoming events, songs and a way for fans to follow along."
      />
    </main>
  )
}
