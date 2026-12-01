'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

/** Creates an untitled song straight away, then opens it to fill in. */
export function NewSongButton() {
  const router = useRouter()
  const utils = trpc.useUtils()
  const createSong = trpc.songs.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.songs.list.invalidate()
      router.push(`/songs/${id}`)
    },
    onError: () => toast.error('Could not add the song — try again.'),
  })

  return (
    <button
      type="button"
      onClick={() => {
        return createSong.mutate({
          title: 'Untitled',
          artist: null,
          key: null,
          capo: null,
          meaning: null,
        })
      }}
      disabled={createSong.isPending}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      New song
    </button>
  )
}
