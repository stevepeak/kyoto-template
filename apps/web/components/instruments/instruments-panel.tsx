'use client'

import { ChevronRight, Piano } from 'lucide-react'
import Link from 'next/link'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { KINDS } from './sample-label-picker'

/** An overview of the user's instruments, each linking to its own page. */
export function InstrumentsPanel() {
  const instruments = trpc.instruments.list.useQuery()
  const samples = trpc.samples.list.useQuery()

  if (instruments.isLoading || samples.isLoading) {
    return <LoadingState variant="block" />
  }
  const allInstruments = instruments.data ?? []
  const allSamples = samples.data ?? []

  return (
    <div className="flex flex-col gap-6">
      {allInstruments.length === 0 ? (
        <EmptyState
          icon={Piano}
          title="No instruments yet"
          description="Add one — a harmonium, a guitar, a hang drum in D minor — then open it to record its notes and chords."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allInstruments.map((instrument) => {
            const ofInstrument = allSamples.filter((s) => {
              return s.instrumentId === instrument.id
            })
            return (
              <li key={instrument.id}>
                <Link
                  href={`/instruments/${instrument.id}`}
                  className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-foreground">
                      {instrument.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {instrument.key || 'Any key'}
                    </p>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {ofInstrument.length === 0
                        ? 'No samples yet'
                        : KINDS.map(({ kind, label, icon: Icon }) => {
                            const count = ofInstrument.filter((s) => {
                              return s.kind === kind
                            }).length
                            if (count === 0) return null
                            return (
                              <span
                                key={kind}
                                className="inline-flex items-center gap-1"
                              >
                                <Icon
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                {count} {count === 1 ? label : `${label}s`}
                              </span>
                            )
                          })}
                    </p>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
