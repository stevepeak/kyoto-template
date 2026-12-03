'use client'

import { toast } from 'sonner'

import { deleteBrandAsset } from '@/lib/brand-upload'
import { trpc } from '@/lib/trpc'

import type { BrandAsset } from './brand-kit'

/** Asks, then removes an asset from the brand kit. */
export function useRemoveBrandAsset(): (asset: BrandAsset) => Promise<void> {
  const utils = trpc.useUtils()
  return async (asset) => {
    if (!window.confirm(`Remove “${asset.name}” from the brand kit?`)) return
    if (!(await deleteBrandAsset({ id: asset.id }))) {
      toast.error(`Could not remove “${asset.name}” — try again.`)
      return
    }
    await utils.brand.get.invalidate()
  }
}
