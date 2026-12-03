'use client'

import { Upload } from 'lucide-react'
import type { ReactElement } from 'react'

import { secondaryButtonClass } from '@/components/settings/styles'
import type { BrandImageKind } from '@/lib/brand-upload'

import { useBrandAssetUpload } from './use-brand-asset-upload'

/** Adds images of one kind (logos, design elements) to the brand kit. */
export function UploadButton({
  kind,
  label,
}: {
  kind: BrandImageKind
  label: string
}): ReactElement {
  const upload = useBrandAssetUpload({ kind })
  return (
    <button
      type="button"
      onClick={upload.pick}
      disabled={upload.isUploading}
      className={`${secondaryButtonClass} shrink-0`}
    >
      <Upload className="h-4 w-4" aria-hidden="true" />
      {upload.isUploading ? 'Uploading…' : label}
    </button>
  )
}
