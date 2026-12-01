'use client'

import type { AssetCrop } from '@app/db'
import { type PointerEvent, type ReactElement, useRef, useState } from 'react'

import { objectPosition } from '@/lib/event-assets'

const overlayButtonClass =
  'rounded-md bg-background/85 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur hover:bg-background'

type CropFrameProps = {
  readonly url: string
  readonly crop: AssetCrop
  readonly width: number
  readonly height: number
  /** Only up and down, e.g. for the banner, whose width varies. */
  readonly isVerticalOnly?: boolean
  readonly onCrop: (crop: AssetCrop) => void
}

/**
 * An image cropped to `width`×`height`'s shape, as an asset shows it. Its
 * Reposition button lets the band drag the image, then save where it sits.
 */
export function CropFrame({
  url,
  crop,
  width,
  height,
  isVerticalOnly = false,
  onCrop,
}: CropFrameProps): ReactElement {
  // The crop being dragged to; `null` when not repositioning.
  const [draft, setDraft] = useState<AssetCrop | null>(null)
  const dragRef = useRef<{
    x: number
    y: number
    crop: AssetCrop
  } | null>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  // How many pixels of the image object-cover crops off, each way.
  const overflow = () => {
    const img = imgRef.current
    if (!img?.naturalWidth) return { x: 0, y: 0 }
    const scale = Math.max(
      img.clientWidth / img.naturalWidth,
      img.clientHeight / img.naturalHeight,
    )
    return {
      x: img.naturalWidth * scale - img.clientWidth,
      y: img.naturalHeight * scale - img.clientHeight,
    }
  }

  const onPointerDown = (e: PointerEvent<HTMLImageElement>) => {
    if (!draft) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { x: e.clientX, y: e.clientY, crop: draft }
  }
  const onPointerMove = (e: PointerEvent<HTMLImageElement>) => {
    const start = dragRef.current
    if (!start) return
    const hidden = overflow()
    // Dragging right or down shows more of the left or top.
    const along = (axis: 'x' | 'y', moved: number) => {
      if (hidden[axis] <= 0 || (axis === 'x' && isVerticalOnly)) {
        return start.crop[axis]
      }
      const next = start.crop[axis] - (moved / hidden[axis]) * 100
      return Math.round(Math.min(100, Math.max(0, next)))
    }
    setDraft({
      x: along('x', e.clientX - start.x),
      y: along('y', e.clientY - start.y),
    })
  }
  const onPointerUp = () => {
    dragRef.current = null
  }

  const ratio = width / height
  return (
    <div
      style={{ aspectRatio: `${width} / ${height}` }}
      // Wide shapes fill the card's width; tall ones its height.
      className={`group/crop relative max-h-full max-w-full overflow-hidden rounded-md bg-muted ${ratio >= 1.3 ? 'w-full' : 'h-full'}`}
    >
      <img
        ref={imgRef}
        src={url}
        alt=""
        draggable={false}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ objectPosition: objectPosition(draft ?? crop) }}
        className={`h-full w-full object-cover select-none ${draft ? 'cursor-move touch-none' : ''}`}
      />
      {draft ? (
        <div className="absolute right-2 bottom-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (draft.x !== crop.x || draft.y !== crop.y) onCrop(draft)
              setDraft(null)
            }}
            className={overlayButtonClass}
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setDraft(null)}
            className={overlayButtonClass}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setDraft(crop)}
          className={`${overlayButtonClass} absolute right-2 bottom-2 group-focus-within/crop:opacity-100 group-hover/crop:opacity-100 md:opacity-0`}
        >
          Reposition
        </button>
      )}
    </div>
  )
}
