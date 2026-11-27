'use client'

import { Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'

import { secondaryButtonClass } from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'

interface DeleteArtistButtonProps {
  artistId: string
}

/** Two clicks to delete: the first arms it, the second confirms. */
export function DeleteArtistButton({ artistId }: DeleteArtistButtonProps) {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [isArmed, setIsArmed] = useState(false)
  const remove = trpc.artists.delete.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.artists.invalidate(), utils.events.invalidate()])
      router.push('/artists')
    },
    onError: () => toast.error('Could not delete the artist — try again.'),
  })

  return (
    <button
      type="button"
      disabled={remove.isPending}
      onClick={() => {
        if (isArmed) remove.mutate({ id: artistId })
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
