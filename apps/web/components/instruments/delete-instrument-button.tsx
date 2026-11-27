'use client'

import { Loader2, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import type { Instrument } from './sample-row'

/** How long to hold the button to delete. */
const HOLD_MS = 800
/** How long the first tap waits for the second. */
const ARMED_MS = 3000

interface DeleteInstrumentButtonProps {
  instrument: Instrument
  sampleCount: number
}

/** Deletes an instrument and its samples — only on a second tap or a held
 * press, so one stray tap can't — then goes back to the instruments list. */
export function DeleteInstrumentButton({
  instrument,
  sampleCount,
}: DeleteInstrumentButtonProps) {
  const utils = trpc.useUtils()
  const router = useRouter()
  const [isArmed, setIsArmed] = useState(false)
  const [isHolding, setIsHolding] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const holdTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  const armTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined)
  /** The hold already deleted; swallow the click that ends it. */
  const didHoldRef = useRef(false)

  useEffect(() => {
    return () => {
      clearTimeout(holdTimerRef.current)
      clearTimeout(armTimerRef.current)
    }
  }, [])

  const remove = async () => {
    clearTimeout(armTimerRef.current)
    setIsDeleting(true)
    const res = await fetch(`/api/instruments/${instrument.id}`, {
      method: 'DELETE',
    })
    if (!res.ok) {
      setIsDeleting(false)
      setIsArmed(false)
      toast.error("Couldn't delete the instrument")
      return
    }
    router.push('/instruments')
    await Promise.all([
      utils.instruments.list.invalidate(),
      utils.samples.list.invalidate(),
    ])
  }

  const startHold = () => {
    didHoldRef.current = false
    setIsHolding(true)
    holdTimerRef.current = setTimeout(() => {
      didHoldRef.current = true
      setIsHolding(false)
      void remove()
    }, HOLD_MS)
  }

  const endHold = () => {
    clearTimeout(holdTimerRef.current)
    setIsHolding(false)
  }

  const onClick = () => {
    if (didHoldRef.current) {
      didHoldRef.current = false
      return
    }
    if (isArmed) {
      void remove()
      return
    }
    setIsArmed(true)
    armTimerRef.current = setTimeout(() => setIsArmed(false), ARMED_MS)
  }

  const samples = `${sampleCount} ${sampleCount === 1 ? 'sample' : 'samples'}`

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={startHold}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onContextMenu={(event) => event.preventDefault()}
      disabled={isDeleting}
      aria-label={
        isArmed
          ? `Tap again to delete ${instrument.name}`
          : `Delete ${instrument.name} (tap twice or hold)`
      }
      title={isArmed ? undefined : 'Tap twice or hold to delete'}
      className={`relative inline-flex touch-none items-center gap-1.5 overflow-hidden rounded-md p-1.5 text-sm select-none disabled:opacity-50 ${
        isArmed
          ? 'bg-destructive px-2.5 font-medium text-white'
          : 'text-muted-foreground hover:bg-muted hover:text-destructive'
      }`}
    >
      {/* Fills while held; deletes when full. */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-destructive/30"
        style={{
          width: isHolding ? '100%' : '0%',
          transition: isHolding ? `width ${HOLD_MS}ms linear` : 'none',
        }}
      />
      {isDeleting ? (
        <Loader2 className="relative h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <Trash2 className="relative h-4 w-4" aria-hidden="true" />
      )}
      {isArmed ? (
        <span className="relative">
          Tap again{sampleCount > 0 ? ` · deletes ${samples}` : ''}
        </span>
      ) : null}
    </button>
  )
}
