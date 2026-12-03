'use client'

import {
  ArrowLeft,
  History,
  MoreHorizontal,
  Printer,
  Sparkles,
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import { groupRuns } from './change-list'
import { FlyerGuidePanel } from './flyer-guide-panel'

interface EventActionsMenuProps {
  eventId: string
  eventName: string
  isLive: boolean
  /** The edits made on this page, oldest first. */
  changes: string[]
}

/** What the menu shows: its items, or one of the panels they open. */
type MenuView = 'menu' | 'flyers' | 'changes'

const itemClass =
  'flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted'

/**
 * The event page's `⋯` menu: Make flyers, the changes made on this page, the
 * printable sheet, and delete. Delete takes two clicks: the first arms it,
 * the second confirms.
 */
export function EventActionsMenu({
  eventId,
  eventName,
  isLive,
  changes,
}: EventActionsMenuProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const ref = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<MenuView | null>(null)
  const [isArmed, setIsArmed] = useState(false)
  const remove = trpc.events.delete.useMutation({
    onSuccess: async () => {
      await utils.events.list.invalidate()
      router.push('/events')
    },
    onError: () => toast.error('Could not delete the event — try again.'),
  })
  const isOpen = view !== null
  const runs = groupRuns(changes)
  const changeCount = `${runs.length} ${runs.length === 1 ? 'change' : 'changes'}`

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        setView(null)
        setIsArmed(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          setView(isOpen ? null : 'menu')
          setIsArmed(false)
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      {view === 'flyers' ? (
        <FlyerGuidePanel eventName={eventName} isLive={isLive} />
      ) : null}
      {view === 'changes' ? (
        <div
          role="dialog"
          aria-label="Changes"
          className="absolute top-full right-0 z-20 mt-1 flex w-72 flex-col rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          <button
            type="button"
            onClick={() => setView('menu')}
            className="flex items-center gap-1.5 border-b border-border px-3 py-2 text-left text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {changeCount}
          </button>
          <ol className="flex max-h-80 flex-col overflow-y-auto p-1">
            {runs.toReversed().map((run, i) => (
              <li
                // Labels repeat; a run's place in the list is its identity.
                key={runs.length - i}
                className="flex items-baseline justify-between gap-2 rounded px-2 py-1.5 text-sm text-foreground"
              >
                {run.label}
                {run.times > 1 && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    ×{run.times}
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
            ⌘Z undoes the newest
          </p>
        </div>
      ) : null}
      {view === 'menu' ? (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 flex min-w-48 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => setView('flyers')}
            className={itemClass}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Make flyers
          </button>
          {runs.length > 0 ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => setView('changes')}
              className={itemClass}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              {changeCount}
            </button>
          ) : null}
          <Link
            href={`/events/${eventId}/sheet`}
            role="menuitem"
            className={itemClass}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Printable sheet
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={remove.isPending}
            onClick={() => {
              if (isArmed) remove.mutate({ id: eventId })
              else setIsArmed(true)
            }}
            className={`${itemClass} text-destructive disabled:opacity-50`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {isArmed ? 'Click again to delete' : 'Delete event'}
          </button>
        </div>
      ) : null}
    </div>
  )
}
