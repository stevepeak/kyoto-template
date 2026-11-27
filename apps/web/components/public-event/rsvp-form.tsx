'use client'

import { CheckCircle2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type ReactElement, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

// The server's limit (`packages/api/src/public-events.ts`).
const MAX_RSVP_GUESTS = 20

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none disabled:opacity-50'

type RsvpFormProps = {
  readonly eventId: string
  /** The band whose site the form is on. */
  readonly handle: string
  /** Only a live event takes RSVPs; the owner's preview shows the form off. */
  readonly isLive: boolean
}

/** Remembers, in this browser, that the visitor already RSVP'd. */
function storageKey(eventId: string): string {
  return `rsvp:${eventId}`
}

function readRsvpd(eventId: string): boolean {
  try {
    return localStorage.getItem(storageKey(eventId)) !== null
  } catch {
    // Storage blocked (private window): the form just shows again.
    return false
  }
}

/** Storage isn't watched; it's read once per render. */
function subscribeNever(): () => void {
  return () => {}
}

/** "I'm coming": name, email or phone, and how many. */
export function RsvpForm({
  eventId,
  handle,
  isLive,
}: RsvpFormProps): ReactElement {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [guests, setGuests] = useState(1)
  const hasRsvpd = useSyncExternalStore(
    subscribeNever,
    () => readRsvpd(eventId),
    () => false,
  )
  // `null` until the visitor acts here; then what they did wins.
  const [isDoneHere, setIsDoneHere] = useState<boolean | null>(null)
  const isDone = isDoneHere ?? hasRsvpd

  const rsvp = trpc.publicEvents.rsvp.useMutation({
    onSuccess: async () => {
      try {
        localStorage.setItem(storageKey(eventId), '1')
      } catch {
        // Storage blocked: they'll see the form again next visit.
      }
      setIsDoneHere(true)
      // The count, on the server-rendered page and in the owner's preview.
      router.refresh()
      await utils.publicEvents.get.invalidate({ id: eventId, handle })
    },
    onError: (error) => toast.error(error.message),
  })

  if (isDone) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
        <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden="true" />
        <p className="font-medium">You&apos;re on the list — see you there!</p>
        <button
          type="button"
          onClick={() => setIsDoneHere(false)}
          className="text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          Change your RSVP
        </button>
      </div>
    )
  }

  const hasContact = email.trim() !== '' || phone.trim() !== ''
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        rsvp.mutate({ eventId, handle, name, email, phone, guests })
      }}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
    >
      <h2 className="text-lg font-semibold">RSVP</h2>
      <input
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={200}
        placeholder="Your name"
        aria-label="Your name"
        autoComplete="name"
        className={inputClass}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={320}
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          className={inputClass}
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={50}
          placeholder="Phone"
          aria-label="Phone"
          autoComplete="tel"
          className={inputClass}
        />
      </div>
      <label className="flex items-center gap-3 text-sm text-muted-foreground">
        How many are coming, with you?
        <input
          type="number"
          min={1}
          max={MAX_RSVP_GUESTS}
          value={guests}
          onChange={(e) => {
            const value = Number(e.target.value)
            setGuests(Math.min(MAX_RSVP_GUESTS, Math.max(1, value || 1)))
          }}
          className={`${inputClass} w-20`}
        />
      </label>
      <p className="text-xs text-muted-foreground">
        Add an email or a phone so we can tell you about changes and future
        events. We never share them.
      </p>
      <button
        type="submit"
        disabled={!isLive || !name.trim() || !hasContact || rsvp.isPending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        {rsvp.isPending ? 'Sending…' : "I'm coming"}
      </button>
      {isLive ? null : (
        <p className="text-center text-xs text-muted-foreground">
          RSVPs open once the event is live.
        </p>
      )}
    </form>
  )
}
