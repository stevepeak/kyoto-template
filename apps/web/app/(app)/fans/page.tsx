import type { Metadata } from 'next'

import { FanCount } from '@/components/songbook/fan-count'
import { FansTable } from '@/components/songbook/fans-table'

export const metadata: Metadata = { title: 'Fans' }

/** Who to tell when there's a new event. */
export default function FansPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Fans
          <FanCount />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The people to contact when you have a new event. Edit any cell in
          place; changes save when you leave it.
        </p>
      </header>
      <FansTable />
    </main>
  )
}
