'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactElement } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { InstrumentCard } from './instrument-card'

type InstrumentViewProps = {
  readonly instrumentId: string
}

/** Loads one instrument and its samples, then opens its editor. */
export function InstrumentView({
  instrumentId,
}: InstrumentViewProps): ReactElement {
  // Set when it was just created, so its name is ready to type over.
  const isNew = useSearchParams().has('new')
  // TODO: an `instruments.get` would save loading every instrument here.
  const instruments = trpc.instruments.list.useQuery()
  const samples = trpc.samples.list.useQuery()

  if (instruments.isLoading || samples.isLoading) {
    return <LoadingState variant="block" />
  }
  const instrument = instruments.data?.find((i) => i.id === instrumentId)

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/instruments"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Instruments
      </Link>
      {instrument ? (
        <InstrumentCard
          key={instrument.id}
          instrument={instrument}
          isNew={isNew}
          samples={(samples.data ?? []).filter(
            (s) => s.instrumentId === instrument.id,
          )}
        />
      ) : (
        <EmptyState title="Instrument not found" />
      )}
    </div>
  )
}
