'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

import { trpc } from '@/lib/trpc'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'

const uploadResponse = z.union([
  z.object({ url: z.string() }),
  z.object({ error: z.string() }),
])

/**
 * The event's banner image: pick a file to upload it (replacing any other),
 * or remove it. Saved straight away, apart from the page's autosave.
 */
export function useEventCover(args: {
  eventId: string
  initialUrl: string | null
}): {
  url: string | null
  isPending: boolean
  pick: () => void
  remove: () => Promise<void>
} {
  const { eventId } = args
  const utils = trpc.useUtils()
  const [url, setUrl] = useState(args.initialUrl)
  const [isPending, setIsPending] = useState(false)
  const endpoint = `/api/events/${eventId}/cover`

  const upload = async (file: File) => {
    setIsPending(true)
    try {
      const body = new FormData()
      body.set('file', file)
      const res = await fetch(endpoint, { method: 'POST', body })
      const parsed = uploadResponse.safeParse(await res.json())
      if (!parsed.success || 'error' in parsed.data) {
        toast.error(
          parsed.success && 'error' in parsed.data
            ? parsed.data.error
            : 'Could not upload the cover — try again.',
        )
        return
      }
      setUrl(parsed.data.url)
      await utils.events.invalidate()
    } finally {
      setIsPending(false)
    }
  }

  const pick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = ACCEPT
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) void upload(file)
    }
    input.click()
  }

  const remove = async () => {
    setIsPending(true)
    try {
      const res = await fetch(endpoint, { method: 'DELETE' })
      if (!res.ok) {
        toast.error('Could not remove the cover — try again.')
        return
      }
      setUrl(null)
      await utils.events.invalidate()
    } finally {
      setIsPending(false)
    }
  }

  return { url, isPending, pick, remove }
}
