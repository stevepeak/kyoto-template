'use client'

import { Trash2 } from 'lucide-react'
import type { ReactElement } from 'react'

import { BrandAssetName } from './brand-asset-name'
import type { BrandAsset } from './brand-kit'
import { useRemoveBrandAsset } from './use-remove-brand-asset'

/** Shows transparency, so a cut-out element reads as one. */
const CHECKERBOARD = {
  backgroundImage: 'repeating-conic-gradient(#f3f4f6 0% 25%, #ffffff 0% 50%)',
  backgroundSize: '16px 16px',
}

/** One logo or design element in the kit: its image, name, and remove. */
export function BrandImageTile({ image }: { image: BrandAsset }): ReactElement {
  const remove = useRemoveBrandAsset()
  return (
    <li className="group relative overflow-hidden rounded-lg border border-gray-200">
      <div
        className="flex aspect-square items-center justify-center p-3"
        style={CHECKERBOARD}
      >
        <img
          src={image.url}
          alt={image.name}
          className="max-h-full max-w-full object-contain"
        />
      </div>
      <div className="border-t border-gray-200 p-1">
        <BrandAssetName asset={image} />
      </div>
      <button
        type="button"
        onClick={() => void remove(image)}
        aria-label={`Remove ${image.name}`}
        className="absolute top-1.5 right-1.5 rounded-md bg-white/90 p-1.5 text-gray-500 opacity-0 shadow-xs group-hover:opacity-100 hover:text-gray-900 focus:opacity-100"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  )
}
