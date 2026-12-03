'use client'

import { Trash2 } from 'lucide-react'
import type { ReactElement } from 'react'

import type { BrandFont } from './brand-kit'
import { useBrandFont } from './use-brand-font'
import { useRemoveBrandAsset } from './use-remove-brand-asset'

/** One Google Font in the kit: its name, a sample set in it, and remove. */
export function BrandFontRow({
  font,
  sample,
}: {
  font: BrandFont
  /** What to set in the font, e.g. the band's name. */
  sample: string
}): ReactElement {
  const isLoaded = useBrandFont(font)
  const remove = useRemoveBrandAsset()
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="px-1 py-0.5 text-sm font-medium text-gray-900">
          {font.name}
        </p>
        <p
          className="truncate px-1 text-2xl text-gray-900"
          style={isLoaded ? { fontFamily: `"${font.name}"` } : undefined}
        >
          {isLoaded === false ? (
            <span className="text-sm text-red-700">
              Couldn’t load this font from Google Fonts.
            </span>
          ) : (
            sample
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={() => void remove(font)}
        aria-label={`Remove ${font.name}`}
        className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  )
}
