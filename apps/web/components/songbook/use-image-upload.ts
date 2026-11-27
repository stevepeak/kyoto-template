'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'

const uploadResponse = z.union([
  z.object({ url: z.string() }),
  z.object({ error: z.string() }),
])

/**
 * One image on a page — an event's banner, an artist's photo: pick a file to
 * upload it to `endpoint` (POST, replacing any other), or remove it (DELETE).
 * Saved straight away, apart from the page's autosave.
 */
export function useImageUpload(args: {
  endpoint: string
  initialUrl: string | null
  /** Names the image in error toasts, e.g. "cover". */
  noun: string
  /** After each upload or removal, e.g. to refetch lists that show it. */
  onChange: () => Promise<unknown>
}): {
  url: string | null
  isPending: boolean
  pick: () => void
  remove: () => Promise<void>
} {
  const { endpoint, noun, onChange } = args
  const [url, setUrl] = useState(args.initialUrl)
  const [isPending, setIsPending] = useState(false)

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
            : `Could not upload the ${noun} — try again.`,
        )
        return
      }
      setUrl(parsed.data.url)
      await onChange()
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
        toast.error(`Could not remove the ${noun} — try again.`)
        return
      }
      setUrl(null)
      await onChange()
    } finally {
      setIsPending(false)
    }
  }

  return { url, isPending, pick, remove }
}
