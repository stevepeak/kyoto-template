'use client'

import type { AppRouter, SampleLabel } from '@app/api'
import type { inferRouterOutputs } from '@trpc/server'
import { Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ChordInput } from '@/components/songbook/chord-input'
import { trpc } from '@/lib/trpc'

import { PITCHES } from './sample-label-picker'
import { playSample, sampleUrl } from './tone-audio'

export type Sample = inferRouterOutputs<AppRouter>['samples']['list'][number]
export type Instrument =
  inferRouterOutputs<AppRouter>['instruments']['list'][number]

const fieldClass =
  'min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm text-foreground outline-none hover:border-input focus:border-input focus:ring-2 focus:ring-ring/20'

interface SampleRowProps {
  sample: Sample
}

/** One saved sample: play it, change its pitch, chord or name, or delete it. */
export function SampleRow({ sample }: SampleRowProps) {
  const utils = trpc.useUtils()
  const [text, setText] = useState(sample.name)
  const [isDeleting, setIsDeleting] = useState(false)
  const update = trpc.samples.update.useMutation({
    onSuccess: () => utils.samples.list.invalidate(),
    onError: (error) => {
      setText(sample.name)
      toast.error(error.message)
    },
  })

  const relabel = (label: SampleLabel) => {
    update.mutate({ id: sample.id, label })
  }

  /** Saves the riff name typed in, or puts back the old one. */
  const saveName = () => {
    const trimmed = text.trim()
    if (!trimmed) setText(sample.name)
    else if (trimmed !== sample.name) relabel({ kind: 'riff', name: trimmed })
  }

  const remove = async () => {
    setIsDeleting(true)
    const res = await fetch(sampleUrl(sample.r2Key), { method: 'DELETE' })
    if (!res.ok) {
      setIsDeleting(false)
      toast.error("Couldn't delete the sample")
      return
    }
    await utils.samples.list.invalidate()
  }

  return (
    <li className="flex items-center gap-2 py-2">
      <button
        type="button"
        onClick={() => void playSample(sampleUrl(sample.r2Key))}
        aria-label={`Play ${sample.name}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover"
      >
        <Play className="h-4 w-4 fill-current" aria-hidden="true" />
      </button>

      {sample.kind === 'note' ? (
        <select
          value={sample.note ?? ''}
          onChange={(event) => {
            relabel({ kind: 'note', note: event.target.value })
          }}
          aria-label="Pitch"
          className={`${fieldClass} font-mono`}
        >
          {PITCHES.map((pitch) => (
            <option key={pitch} value={pitch}>
              {pitch}
            </option>
          ))}
        </select>
      ) : null}
      {sample.kind === 'chord' ? (
        <ChordInput
          initial={sample.chord ?? ''}
          onCommit={(chord) => {
            if (chord !== sample.chord) relabel({ kind: 'chord', chord })
          }}
          aria-label="Chord"
          className={`${fieldClass} w-28 font-mono font-bold`}
        />
      ) : null}
      {sample.kind === 'riff' ? (
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={saveName}
          aria-label="Riff name"
          maxLength={100}
          className={`${fieldClass} flex-1`}
        />
      ) : null}

      <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
        {(sample.durationMs / 1000).toFixed(1)}s
      </span>
      <button
        type="button"
        onClick={() => void remove()}
        disabled={isDeleting}
        aria-label={`Delete ${sample.name}`}
        className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  )
}
