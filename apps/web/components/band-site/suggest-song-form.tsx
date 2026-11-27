'use client'

import { type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import { siteInputClass } from './styles'

type SuggestSongFormProps = {
  /** The band whose site this is. */
  readonly handle: string
}

/** A visitor's song idea, sent to the band. */
export function SuggestSongForm({
  handle,
}: SuggestSongFormProps): ReactElement {
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const [isSent, setIsSent] = useState(false)
  const suggest = trpc.site.suggestSong.useMutation({
    onSuccess: () => {
      setIsSent(true)
      setName('')
      setLink('')
    },
    onError: (error) => toast.error(error.message),
  })

  if (isSent) {
    return (
      <p className="text-sm text-muted-foreground">
        Thanks — we&apos;ll give it a listen.{' '}
        <button
          type="button"
          onClick={() => setIsSent(false)}
          className="hover:text-foreground hover:underline"
        >
          Suggest another
        </button>
      </p>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        suggest.mutate({ handle, name, link, notes: null })
      }}
      className="flex flex-col gap-2 sm:flex-row"
    >
      <input
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={200}
        placeholder="Song name"
        aria-label="Song name"
        className={siteInputClass}
      />
      <input
        type="url"
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="YouTube or Spotify link (optional)"
        aria-label="Link"
        className={siteInputClass}
      />
      <button
        type="submit"
        disabled={!name.trim() || suggest.isPending}
        className="shrink-0 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        Suggest
      </button>
    </form>
  )
}
