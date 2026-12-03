'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import {
  type BrandImageKind,
  IMAGE_ACCEPT,
  pickFiles,
  uploadBrandAsset,
} from '@/lib/brand-upload'
import { trpc } from '@/lib/trpc'

/** Picks one or more files and adds each to the brand kit as `kind`. */
export function useBrandAssetUpload(args: { kind: BrandImageKind }): {
  isUploading: boolean
  pick: () => void
} {
  const { kind } = args
  const utils = trpc.useUtils()
  const [isUploading, setIsUploading] = useState(false)

  async function upload(files: File[]): Promise<void> {
    if (files.length === 0) return
    setIsUploading(true)
    try {
      for (const file of files) {
        const result = await uploadBrandAsset({ kind, file })
        if ('error' in result) toast.error(`${file.name}: ${result.error}`)
      }
      await utils.brand.get.invalidate()
    } finally {
      setIsUploading(false)
    }
  }

  return {
    isUploading,
    pick: () => {
      return pickFiles({
        accept: IMAGE_ACCEPT,
        onPick: (files) => void upload(files),
      })
    },
  }
}
