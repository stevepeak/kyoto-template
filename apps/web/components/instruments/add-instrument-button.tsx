'use client'

import { Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

/** Creates a blank instrument and opens it, ready to name. */
export function AddInstrumentButton() {
  const utils = trpc.useUtils()
  const router = useRouter()
  const create = trpc.instruments.create.useMutation({
    onSuccess: async ({ id }) => {
      await utils.instruments.list.invalidate()
      router.push(`/instruments/${id}?new=1`)
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <button
      type="button"
      onClick={() => create.mutate({ name: 'New instrument', key: null })}
      disabled={create.isPending}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
    >
      <Plus className="h-4 w-4" aria-hidden="true" />
      Add instrument
    </button>
  )
}
