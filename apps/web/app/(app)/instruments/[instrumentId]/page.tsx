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
    <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-8">
      <InstrumentView instrumentId={instrumentId} />
    </main>
  )
}
