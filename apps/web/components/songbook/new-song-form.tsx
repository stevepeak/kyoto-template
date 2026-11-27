'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type FormEvent, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

/** Name a new song; it's saved straight away, then opens to fill in. */
export function NewSongForm() {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [title, setTitle] = useState('')
  const createSong = trpc.songs.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.songs.list.invalidate()
      router.push(`/songs/${id}`)
    },
    onError: () => toast.error('Could not add the song — try again.'),
  })

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) return
    createSong.mutate({
      title: trimmed,
      artist: null,
      key: null,
      capo: null,
      meaning: null,
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-wrap gap-2 sm:w-auto"
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="New song title"
        spellCheck={false}
        aria-label="New song title"
        maxLength={200}
        className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/20 sm:w-56"
      />
      <button
        type="submit"
        disabled={!title.trim() || createSong.isPending}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        New song
      </button>
    </form>
  )
}
