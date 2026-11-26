import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { TagManager } from '@/components/songbook/tag-manager'

export const metadata: Metadata = { title: 'Tags' }

/** The user's saved song tags: add, rename, delete. */
export default function TagsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10 md:px-8">
      <header>
        <Link
          href="/songs"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Songs
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
          Tags
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Renaming or deleting a tag updates every song that has it.
        </p>
      </header>
      <TagManager />
    </main>
  )
}
