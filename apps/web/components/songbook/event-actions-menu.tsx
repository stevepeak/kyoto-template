'use client'

import { MoreHorizontal, Printer, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

interface EventActionsMenuProps {
  eventId: string
}

/**
 * The event page's `⋯` menu: the printable sheet, and delete. Delete takes two clicks: the first arms it, the
 * second confirms.
 */
export function EventActionsMenu({ eventId }: EventActionsMenuProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isArmed, setIsArmed] = useState(false)
  const remove = trpc.events.delete.useMutation({
    onSuccess: async () => {
      await utils.events.list.invalidate()
      router.push('/events')
    },
    onError: () => toast.error('Could not delete the event — try again.'),
  })

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !ref.current?.contains(e.target as Node)
      ) {
        setIsOpen(false)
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
          setIsOpen(!isOpen)
          setIsArmed(false)
        }}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 flex min-w-48 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <Link
            href={`/events/${eventId}/sheet`}
            role="menuitem"
            className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted"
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
            className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-destructive hover:bg-muted disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {isArmed ? 'Click again to delete' : 'Delete event'}
          </button>
        </div>
      )}
    </div>
  )
}
