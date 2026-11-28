import type { Metadata } from 'next'

import { AddInstrumentButton } from '@/components/instruments/add-instrument-button'
import { InstrumentsPanel } from '@/components/instruments/instruments-panel'

export const metadata: Metadata = { title: 'Instruments' }

/** Instruments built from recorded samples. */
export default function InstrumentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Instruments
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Add the instruments you play, then record their notes and chords to
            play your songs with.
          </p>
        </div>
        <AddInstrumentButton />
      </header>
      <InstrumentsPanel />
    </main>
  )
}
