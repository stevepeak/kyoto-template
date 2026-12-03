'use client'

import { type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { trpc } from '@/lib/trpc'

import type { BrandAsset } from './brand-kit'

/** An asset's name, renamed in place when the field loses focus. */
export function BrandAssetName({ asset }: { asset: BrandAsset }): ReactElement {
  const utils = trpc.useUtils()
  const [name, setName] = useState(asset.name)
  const rename = trpc.brand.renameAsset.useMutation({
    onSuccess: () => utils.brand.get.invalidate(),
    onError: () => {
      toast.error('Could not rename it — try again.')
      setName(asset.name)
    },
  })

  function save(): void {
    const trimmed = name.trim()
    if (!trimmed) {
      setName(asset.name)
      return
    }
    if (trimmed !== asset.name) rename.mutate({ id: asset.id, name: trimmed })
  }

  return (
    <input
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      aria-label="Name"
      maxLength={100}
      className="w-full min-w-0 rounded border border-transparent bg-transparent px-1 py-0.5 text-sm font-medium text-gray-900 hover:border-gray-200 focus:border-gray-900 focus:outline-none"
    />
  )
}
