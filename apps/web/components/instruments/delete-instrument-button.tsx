'use client'

import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import type { Instrument } from './sample-row'

interface DeleteInstrumentButtonProps {
  instrument: Instrument
  sampleCount: number
}

/** Deletes an instrument and its samples, asking first when it has any. */
export function DeleteInstrumentButton({
  instrument,
  sampleCount,
}: DeleteInstrumentButtonProps) {
  const utils = trpc.useUtils()
  const [isConfirming, setIsConfirming] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const remove = async () => {
    setIsDeleting(true)
    const res = await fetch(`/api/instruments/${instrument.id}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      setIsDeleting(false)
      toast.error("Couldn't delete the instrument")
      return
    }
    await Promise.all([
      utils.instruments.list.invalidate(),
      utils.samples.list.invalidate(),
    ])
  }

  if (isConfirming) {
    return (
      <div className="flex items-center gap-1.5 text-sm">
        <button
          type="button"
          onClick={() => void remove()}
          disabled={isDeleting}
          className="rounded-md bg-destructive px-2.5 py-1 font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          Delete {sampleCount} {sampleCount === 1 ? 'sample' : 'samples'}
        </button>
        <button
          type="button"
          onClick={() => setIsConfirming(false)}
          className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted"
        >
          Cancel
        </button>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={() => {
        if (sampleCount > 0) setIsConfirming(true)
        else void remove()
      }}
      disabled={isDeleting}
      aria-label={`Delete ${instrument.name}`}
      className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  )
}
