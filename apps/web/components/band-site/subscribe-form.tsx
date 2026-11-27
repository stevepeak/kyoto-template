'use client'

import { type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import { siteInputClass } from './styles'

type SubscribeFormProps = {
  /** The band whose mailing list this is. */
  readonly handle: string
}

/** Joins the band's mailing list. */
export function SubscribeForm({ handle }: SubscribeFormProps): ReactElement {
  const [email, setEmail] = useState('')
  const subscribe = trpc.site.subscribe.useMutation({
    onError: (error) => toast.error(error.message),
  })

  if (subscribe.isSuccess) {
    return (
      <p className="text-sm text-muted-foreground">You&apos;re on the list.</p>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        subscribe.mutate({ handle, name: null, email })
      }}
      className="flex flex-col gap-2 sm:flex-row"
    >
      <input
        required
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        maxLength={320}
        placeholder="you@example.com"
        aria-label="Email"
        autoComplete="email"
        className={siteInputClass}
      />
      <button
        type="submit"
        disabled={!email.trim() || subscribe.isPending}
        className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        Join the list
      </button>
    </form>
  )
}
