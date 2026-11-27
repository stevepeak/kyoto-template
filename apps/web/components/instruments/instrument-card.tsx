'use client'

import { Mic } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import { DeleteInstrumentButton } from './delete-instrument-button'
import { RecorderPanel } from './recorder-panel'
import { KINDS, PITCHES } from './sample-label-picker'
import { type Instrument, type Sample, SampleRow } from './sample-row'
import { SamplerKeys } from './sampler-keys'
import { sampleUrl } from './tone-audio'

interface InstrumentCardProps {
  instrument: Instrument
  /** This instrument's samples. */
  samples: Sample[]
  /** Just created: focus its name, selected, so typing replaces it. */
  isNew?: boolean
}

/** Notes low to high; chords and riffs by name. */
function byPitchOrName(a: Sample, b: Sample): number {
  if (a.note && b.note) return PITCHES.indexOf(a.note) - PITCHES.indexOf(b.note)
  return a.name.localeCompare(b.name)
}

/** An instrument and its samples: record new ones, and play its notes on
 * a keyboard. */
export function InstrumentCard({
  instrument,
  samples,
  isNew = false,
}: InstrumentCardProps) {
  const utils = trpc.useUtils()
  const [name, setName] = useState(instrument.name)
  const [key, setKey] = useState(instrument.key ?? '')
  const [isRecording, setIsRecording] = useState(samples.length === 0)
  const update = trpc.instruments.update.useMutation({
    onSuccess: () => utils.instruments.list.invalidate(),
    onError: (error) => toast.error(error.message),
  })

  const save = () => {
    const trimmedName = name.trim()
    if (!trimmedName) setName(instrument.name)
    const next = { name: trimmedName || instrument.name, key: key.trim() }
    if (next.name !== instrument.name || next.key !== (instrument.key ?? '')) {
      update.mutate({ id: instrument.id, ...next })
    }
  }

  const urls = Object.fromEntries(
    samples.flatMap((s) => (s.note ? [[s.note, sampleUrl(s.r2Key)]] : [])),
  )

  return (
    <article className="flex flex-col gap-5 rounded-lg border border-border bg-card p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={save}
          autoFocus={isNew}
          onFocus={(event) => event.target.select()}
          aria-label="Instrument name"
          maxLength={100}
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-lg font-semibold text-foreground outline-none hover:border-input focus:ring-2 focus:ring-ring/20"
        />
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Key
          <input
            value={key}
            onChange={(event) => setKey(event.target.value)}
            onBlur={save}
            placeholder="Any"
            maxLength={30}
            className="w-28 rounded-md border border-input bg-background px-2 py-1 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/20"
          />
        </label>
        <DeleteInstrumentButton
          instrument={instrument}
          sampleCount={samples.length}
        />
      </header>

      {Object.keys(urls).length > 0 ? <SamplerKeys urls={urls} /> : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Samples · {samples.length}
          </h3>
          {isRecording ? null : (
            <button
              type="button"
              onClick={() => setIsRecording(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              Add sample
            </button>
          )}
        </div>
        {isRecording ? (
          <RecorderPanel
            instrumentId={instrument.id}
            onClose={() => setIsRecording(false)}
          />
        ) : null}
        {KINDS.map(({ kind, label, icon: Icon }) => {
          const ofKind = samples
            .filter((s) => s.kind === kind)
            .sort(byPitchOrName)
          if (ofKind.length === 0) return null
          return (
            <div key={kind}>
              <h4 className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Icon
                  className="h-4 w-4 text-muted-foreground"
                  aria-hidden="true"
                />
                {label}s
              </h4>
              <ul className="divide-y divide-border">
                {ofKind.map((sample) => (
                  <SampleRow key={sample.id} sample={sample} />
                ))}
              </ul>
            </div>
          )
        })}
      </section>
    </article>
  )
}
