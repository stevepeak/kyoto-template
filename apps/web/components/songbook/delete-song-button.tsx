'use client'

import { Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import { secondaryButtonClass } from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'

interface DeleteSongButtonProps {
  songId: string
}

/** Two clicks to delete: the first arms it, the second confirms. */
export function DeleteSongButton({ songId }: DeleteSongButtonProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [isArmed, setIsArmed] = useState(false)
  const remove = trpc.songs.delete.useMutation({
    onSuccess: async () => {
      await utils.songs.invalidate()
      await utils.events.invalidate()
      router.push('/songs')
    },
    onError: () => toast.error('Could not delete the song — try again.'),
  })

  return (
    <button
      type="button"
      disabled={remove.isPending}
      onClick={() => {
        if (isArmed) remove.mutate({ id: songId })
        else setIsArmed(true)
      }}
      onBlur={() => setIsArmed(false)}
      className={`${secondaryButtonClass} text-destructive`}
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
      {isArmed ? 'Confirm delete' : 'Delete'}
    </button>
  )
}
