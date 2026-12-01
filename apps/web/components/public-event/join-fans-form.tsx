'use client'

import { CheckCircle2 } from 'lucide-react'
import { type ReactElement, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

const inputClass =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-ring focus:outline-none disabled:opacity-50'

type JoinFansFormProps = {
  readonly eventId: string
  /** The band whose fans they join. */
  readonly handle: string
  readonly bandName: string
  /** Only a live event takes sign-ups; the owner's preview shows the form off. */
  readonly isLive: boolean
}

/** Remembers, in this browser, that the visitor already joined this band. */
function storageKey(handle: string): string {
  return `fan:${handle}`
}

function readJoined(handle: string): boolean {
  try {
    return localStorage.getItem(storageKey(handle)) !== null
  } catch {
    // Storage blocked (private window): the form just shows again.
    return false
  }
}

/** Storage isn't watched; it's read once per render. */
function subscribeNever(): () => void {
  return () => {}
}

/** "Join as a fan": a name, and optionally an email and phone. */
export function JoinFansForm({
  eventId,
  handle,
  bandName,
  isLive,
}: JoinFansFormProps): ReactElement {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const hasJoined = useSyncExternalStore(
    subscribeNever,
    () => readJoined(handle),
    () => false,
  )
  // `null` until the visitor acts here; then what they did wins.
  const [isDoneHere, setIsDoneHere] = useState<boolean | null>(null)
  const isDone = isDoneHere ?? hasJoined

  const join = trpc.publicEvents.joinFans.useMutation({
    onSuccess: () => {
      try {
        localStorage.setItem(storageKey(handle), '1')
      } catch {
        // Storage blocked: they'll see the form again next visit.
      }
      setIsDoneHere(true)
    },
    onError: (error) => toast.error(error.message),
  })

  if (isDone) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-6 text-center">
        <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden="true" />
        <p className="font-medium">
          You&apos;re a fan of {bandName} — we&apos;ll keep you posted.
        </p>
        <button
          type="button"
          onClick={() => setIsDoneHere(false)}
          className="text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          Update your details
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        join.mutate({ eventId, handle, name, email, phone })
      }}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5"
    >
      <div>
        <h2 className="text-lg font-semibold">Join as a fan</h2>
        <p className="text-sm text-muted-foreground">
          Hear about {bandName}&apos;s new events.
        </p>
      </div>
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
          placeholder="Email (optional)"
          aria-label="Email"
          autoComplete="email"
          className={inputClass}
        />
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={50}
          placeholder="Phone (optional)"
          aria-label="Phone"
          autoComplete="tel"
          className={inputClass}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        We never share your details.
      </p>
      <button
        type="submit"
        disabled={!isLive || !name.trim() || join.isPending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        {join.isPending ? 'Joining…' : 'Join'}
      </button>
      {isLive ? null : (
        <p className="text-center text-xs text-muted-foreground">
          Sign-ups open once the event is live.
        </p>
      )}
    </form>
  )
}
