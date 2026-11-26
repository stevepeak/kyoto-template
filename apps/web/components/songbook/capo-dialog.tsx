'use client'

import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { capoOptions, type ShapeDifficulty } from '@/lib/songbook/chords'

const DIFFICULTY_CLASS: Record<ShapeDifficulty, string> = {
  easy: 'text-foreground',
  barre: 'text-amber-600 dark:text-amber-400',
  hard: 'text-destructive',
}

interface CapoDialogProps {
  chords: string[]
  /** The capo picked, highlighted in the list; `null` when none is. */
  capo: number | null
  suggested: number | null
  onPick: (capo: number) => void
  onClose: () => void
}

/** Every capo position side by side, with its shapes, to pick one from. */
export function CapoDialog({
  chords,
  capo,
  suggested,
  onPick,
  onClose,
}: CapoDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      className="m-auto w-full max-w-2xl rounded-xl border bg-background p-0 text-foreground shadow-xl"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Capo position</h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close"
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-auto">
          <div
            role="radiogroup"
            aria-label="Capo position"
            className="grid gap-1 font-mono text-sm"
            style={{
              gridTemplateColumns: `max-content repeat(${chords.length}, max-content) 1fr`,
            }}
          >
            {capoOptions({ chords }).map((option) => {
              const isPicked = option.capo === capo
              return (
                <button
                  key={option.capo}
                  type="button"
                  role="radio"
                  aria-checked={isPicked}
                  onClick={() => {
                    onPick(option.capo)
                    ref.current?.close()
                  }}
                  className={`col-span-full grid grid-cols-subgrid items-center gap-x-4 rounded-md px-3 py-1.5 text-left transition-colors ${
                    isPicked
                      ? 'bg-primary/10 ring-1 ring-primary'
                      : 'hover:bg-muted'
                  }`}
                >
                  <span className="text-xs text-muted-foreground">
                    {option.capo === 0 ? 'No capo' : `Capo ${option.capo}`}
                  </span>
                  {option.shapes.map((shape, i) => (
                    <span
                      key={chords[i]}
                      className={`font-bold ${DIFFICULTY_CLASS[shape.difficulty]}`}
                    >
                      {shape.name}
                    </span>
                  ))}
                  <span className="justify-self-end text-xs text-muted-foreground">
                    {option.capo === suggested ? 'Suggested' : null}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          <span className={DIFFICULTY_CLASS.easy}>Open shape</span> ·{' '}
          <span className={DIFFICULTY_CLASS.barre}>Barre</span> ·{' '}
          <span className={DIFFICULTY_CLASS.hard}>Hard</span>
        </p>
      </div>
    </dialog>,
    document.body,
  )
}
