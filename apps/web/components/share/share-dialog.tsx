'use client'

import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

import { PRODUCT_NAME } from '@/lib/brand'

import { ShareLinks } from './share-links'

export type ShareDialogProps = {
  onClose: () => void
}

/** "Share {product}" modal: the app's home URL plus the share icons. */
export function ShareDialog({ onClose }: ShareDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  // Only rendered after a click, so `window` is always there.
  const url = `${window.location.origin}/`

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // A click on the backdrop lands on the <dialog> itself.
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close()
      }}
      className="m-auto w-full max-w-sm rounded-xl border border-gray-200 bg-white p-0 shadow-xl"
    >
      <div className="flex items-center gap-3 border-b border-gray-200 px-5 py-4">
        <h2 className="flex-1 text-base font-semibold text-gray-900">
          Share {PRODUCT_NAME}
        </h2>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close"
          className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-col items-center gap-4 px-5 py-5">
        <input
          type="text"
          readOnly
          value={url}
          aria-label="Link to share"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700"
        />
        <ShareLinks url={url} />
      </div>
    </dialog>
  )
}
