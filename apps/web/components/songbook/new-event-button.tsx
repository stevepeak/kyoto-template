'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

/** Creates an "Untitled" event with no date and opens it to fill in. */
export function NewEventButton() {
  const router = useRouter()
  const utils = trpc.useUtils()
  const createEvent = trpc.events.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.events.list.invalidate()
      router.push(`/events/${id}`)
    },
    onError: () => toast.error('Could not create the event — try again.'),
  })

  return (
    <button
      type="button"
      onClick={() => createEvent.mutate({ name: 'Untitled', date: null })}
      disabled={createEvent.isPending}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      New event
    </button>
  )
}
