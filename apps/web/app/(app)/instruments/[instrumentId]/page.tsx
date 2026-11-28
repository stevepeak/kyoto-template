import type { Metadata } from 'next'

import { InstrumentView } from '@/components/instruments/instrument-view'

export const metadata: Metadata = { title: 'Instrument' }

export default async function Page({
  params,
}: {
  params: Promise<{ instrumentId: string }>
}) {
  const { instrumentId } = await params
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 md:px-8 md:py-10">
      <InstrumentView instrumentId={instrumentId} />
    </main>
  )
}
