'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

const fieldClass =
  'rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/20'

/** Name and date a new event, then go choose its songs. */
export function NewEventForm() {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const createEvent = trpc.events.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.events.list.invalidate()
      router.push(`/events/${id}`)
    },
    onError: () => toast.error('Could not create the event — try again.'),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed) createEvent.mutate({ name: trimmed, date: date || null })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-wrap gap-2 sm:w-auto"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="New event name"
        aria-label="New event name"
        maxLength={200}
        className={`${fieldClass} min-w-0 flex-1 sm:w-56`}
      />
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        aria-label="Event date"
        className={fieldClass}
      />
      <button
        type="submit"
        disabled={!name.trim() || createEvent.isPending}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        New event
      </button>
    </form>
  )
}
