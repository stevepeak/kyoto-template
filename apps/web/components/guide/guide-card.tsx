'use client'

import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { type ReactNode, useState, useSyncExternalStore } from 'react'

export type GuideStep = {
  title: string
  body: ReactNode
  /** A small schematic of the idea, drawn on the card's tinted panel. */
  graphic: ReactNode
}

/** A key to press, drawn as a keycap: `Press <Key>H</Key>`. */
export function Key({ children }: { children: ReactNode }): ReactNode {
  return (
    <kbd className="mx-0.5 inline-flex h-[1.5em] min-w-[1.5em] items-center justify-center rounded-[5px] border border-b-2 border-border bg-background px-1 align-[0.1em] font-mono text-[0.85em] leading-none font-semibold text-foreground shadow-sm">
      {children}
    </kbd>
  )
}

const STEP_BUTTON_CLASS =
  'inline-flex h-8 items-center justify-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground shadow-xs hover:bg-muted disabled:pointer-events-none disabled:opacity-50'

/** A short walkthrough: a tinted panel with a schematic on the left, the
 * step's title and copy on the right, stepped through with Back and Next. */
function GuideCard(args: {
  steps: GuideStep[]
  onClose: () => void
}): ReactNode {
  const { steps, onClose } = args
  const [index, setIndex] = useState(0)
  const step = steps[index]
  if (!step) return null
  const isLast = index === steps.length - 1

  return (
    <section
      aria-label="Guide"
      aria-roledescription="carousel"
      className="relative flex w-[440px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-blue-200 bg-blue-50 shadow-lg dark:border-blue-900 dark:bg-blue-950"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Hide guide"
        className="absolute top-2 right-2 rounded-md p-1 text-muted-foreground hover:bg-blue-100 hover:text-foreground dark:hover:bg-blue-900"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
      <div
        aria-hidden="true"
        className="flex w-[45%] shrink-0 items-center justify-center bg-blue-100 p-4 dark:bg-blue-900/60"
      >
        <div className="w-full rounded-xl bg-background p-3 shadow-sm">
          {step.graphic}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-4">
        <h2
          className="pr-5 text-sm font-semibold text-foreground"
          aria-live="polite"
        >
          {step.title}
        </h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {step.body}
        </p>
        <div className="mt-1 flex items-center gap-2">
          <button
            type="button"
            aria-label="Back"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
            className={`${STEP_BUTTON_CLASS} w-8 px-0`}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIndex(isLast ? 0 : index + 1)}
            className={STEP_BUTTON_CLASS}
          >
            {isLast ? 'Start over' : 'Next'}
            {isLast ? null : (
              <ArrowRight className="size-3.5" aria-hidden="true" />
            )}
          </button>
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {index + 1} / {steps.length}
          </span>
        </div>
      </div>
    </section>
  )
}

const STORE_PREFIX = 'guide-hidden:'

function readHidden(args: { id: string }): boolean {
  try {
    return window.localStorage.getItem(STORE_PREFIX + args.id) === '1'
  } catch {
    return false
  }
}

function writeHidden(args: { id: string; isHidden: boolean }): void {
  try {
    if (args.isHidden) {
      window.localStorage.setItem(STORE_PREFIX + args.id, '1')
    } else {
      window.localStorage.removeItem(STORE_PREFIX + args.id)
    }
  } catch {
    // A blocked store only means the guide shows again next visit.
  }
}

const noSubscribe = () => () => {}

/**
 * A (?) button with a {@link GuideCard} dropping down from it. The (?) or
 * the card's × folds it away and the (?) unfolds it again; this browser
 * remembers which, per `id`.
 */
export function PopoverGuide(args: {
  /** Names the guide for the remembered open/closed state. */
  id: string
  /** What the guide explains, for the (?) button's accessible name. */
  label: string
  steps: GuideStep[]
}): ReactNode {
  const { id, label, steps } = args
  // The server can't know, so it renders the (?) alone and the card unfolds
  // after hydration for whoever hasn't closed it.
  const storedHidden = useSyncExternalStore(
    noSubscribe,
    () => readHidden({ id }),
    () => true,
  )
  const [hidden, setHidden] = useState<boolean | null>(null)
  const isOpen = !(hidden ?? storedHidden)
  const toggle = (isHidden: boolean) => {
    setHidden(isHidden)
    writeHidden({ id, isHidden })
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => toggle(isOpen)}
        aria-label={`${isOpen ? 'Hide' : 'Show'} guide: ${label}`}
        aria-expanded={isOpen}
        title={label}
        className="flex size-7 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-100 aria-expanded:bg-blue-100 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900 dark:aria-expanded:bg-blue-900"
      >
        ?
      </button>
      {isOpen ? (
        <div className="absolute top-full right-0 z-40 mt-2 origin-top-right transition-[opacity,scale] duration-300 ease-out starting:scale-[0.08] starting:opacity-0">
          <GuideCard steps={steps} onClose={() => toggle(true)} />
        </div>
      ) : null}
    </div>
  )
}
