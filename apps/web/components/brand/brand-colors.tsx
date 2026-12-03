'use client'

import { Plus, X } from 'lucide-react'
import { type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { secondaryButtonClass } from '@/components/settings/styles'
import { trpc } from '@/lib/trpc'

import type { BrandColor } from './brand-kit'

/** The band's colours: swatches to remove, and a picker to add one. */
export function BrandColors({
  colors,
}: {
  colors: BrandColor[]
}): ReactElement {
  const utils = trpc.useUtils()
  const [hex, setHex] = useState('#c89b3c')
  const onSettled = () => utils.brand.get.invalidate()
  const add = trpc.brand.addColor.useMutation({
    onSettled,
    onError: () => toast.error('Could not add the colour — try again.'),
  })
  const remove = trpc.brand.removeColor.useMutation({
    onSettled,
    onError: () => toast.error('Could not remove the colour — try again.'),
  })

  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((color) => (
        <span
          key={color.id}
          className="group inline-flex items-center gap-1.5 rounded-full border border-gray-200 py-1 pr-1.5 pl-1"
        >
          <span
            className="h-6 w-6 rounded-full border border-black/10"
            style={{ backgroundColor: color.hex }}
            aria-hidden="true"
          />
          <code className="font-mono text-xs text-gray-600">{color.hex}</code>
          <button
            type="button"
            onClick={() => remove.mutate({ id: color.id })}
            aria-label={`Remove ${color.hex}`}
            className="rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <input
          type="color"
          value={hex}
          onChange={(e) => setHex(e.target.value)}
          aria-label="New colour"
          className="h-8 w-8 cursor-pointer rounded border border-gray-300 bg-white p-0.5"
        />
        <button
          type="button"
          onClick={() => add.mutate({ hex })}
          disabled={add.isPending}
          className={secondaryButtonClass}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add colour
        </button>
      </span>
    </div>
  )
}
