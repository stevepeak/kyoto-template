'use client'

import { Piano, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { InstrumentCard } from './instrument-card'

const inputClass =
  'rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-ring/20'

/** The user's instruments, each with its samples, and a box to add one. */
export function InstrumentsPanel() {
  const utils = trpc.useUtils()
  const instruments = trpc.instruments.list.useQuery()
  const samples = trpc.samples.list.useQuery()
  const [name, setName] = useState('')
  const [key, setKey] = useState('')
  const create = trpc.instruments.create.useMutation({
    onSuccess: async () => {
      setName('')
      setKey('')
      await utils.instruments.list.invalidate()
    },
    onError: (error) => toast.error(error.message),
  })

  if (instruments.isLoading || samples.isLoading) {
    return <LoadingState variant="block" />
  }
  const allInstruments = instruments.data ?? []
  const allSamples = samples.data ?? []

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim()) create.mutate({ name: name.trim(), key: key.trim() })
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="New instrument, e.g. Hang drum"
          aria-label="Instrument name"
          maxLength={100}
          className={`${inputClass} sm:flex-1`}
        />
        <input
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="Key (optional), e.g. D minor"
          aria-label="Key"
          maxLength={30}
          className={`${inputClass} sm:w-56`}
        />
        <button
          type="submit"
          disabled={create.isPending || !name.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add instrument
        </button>
      </form>

      {allInstruments.length === 0 ? (
        <EmptyState
          icon={Piano}
          title="No instruments yet"
          description="Add one above — a harmonium, a guitar, a hang drum in D minor — then record its notes and chords."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {allInstruments.map((instrument) => (
            <InstrumentCard
              key={instrument.id}
              instrument={instrument}
              samples={allSamples.filter((s) => {
                return s.instrumentId === instrument.id
              })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
