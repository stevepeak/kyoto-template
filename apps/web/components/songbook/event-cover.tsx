'use client'

import { type ReactElement, type PointerEvent, useRef, useState } from 'react'

const buttonClass =
  'rounded-md bg-background/85 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur hover:bg-background disabled:opacity-50'

type EventCoverProps = {
  readonly url: string
  /** % from the image's top that shows when cropped. */
  readonly position: number
  readonly isPending: boolean
  readonly onPick: () => void
  readonly onRemove: () => void
  readonly onReposition: (args: { position: number }) => void
}

/**
 * The event's banner, with Change / Reposition / Remove over it. Reposition
 * works as in Notion: drag the image up or down, then save.
 */
export function EventCover({
  url,
  position,
  isPending,
  onPick,
  onRemove,
  onReposition,
}: EventCoverProps): ReactElement {
  // The position being dragged to; `null` when not repositioning.
  const [draft, setDraft] = useState<number | null>(null)
  const dragRef = useRef<{ y: number; position: number } | null>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const isRepositioning = draft !== null

  // How many pixels of the image object-cover crops off, top and bottom.
  const overflow = () => {
    const img = imgRef.current
    if (!img || !img.naturalWidth) return 0
    const scale = Math.max(
      img.clientWidth / img.naturalWidth,
      img.clientHeight / img.naturalHeight,
    )
    return img.naturalHeight * scale - img.clientHeight
  }

  const onPointerDown = (e: PointerEvent<HTMLImageElement>) => {
    if (draft === null) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { y: e.clientY, position: draft }
  }
  const onPointerMove = (e: PointerEvent<HTMLImageElement>) => {
    const start = dragRef.current
    const hidden = overflow()
    if (!start || hidden <= 0) return
    // Dragging down shows more of the top.
    const next = start.position - ((e.clientY - start.y) / hidden) * 100
    setDraft(Math.round(Math.min(100, Math.max(0, next))))
  }
  const onPointerUp = () => {
    dragRef.current = null
  }

  return (
    <div className="group/cover relative -mx-4 -mt-6 h-48 bg-muted sm:-mx-6 md:-mx-8 md:h-56">
      <img
        ref={imgRef}
        src={url}
        alt=""
        draggable={false}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ objectPosition: `center ${draft ?? position}%` }}
        className={`h-full w-full object-cover select-none ${isRepositioning ? 'cursor-move touch-none' : ''}`}
      />
      {isRepositioning ? (
        <>
          <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md bg-background/85 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur">
            Drag image to reposition
          </span>
          <div className="absolute right-4 bottom-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (draft !== position) onReposition({ position: draft })
                setDraft(null)
              }}
              className={buttonClass}
            >
              Save position
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className={buttonClass}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <div className="absolute right-4 bottom-3 flex gap-1.5 group-focus-within/cover:opacity-100 group-hover/cover:opacity-100 md:opacity-0">
          <button
            type="button"
            disabled={isPending}
            onClick={onPick}
            className={buttonClass}
          >
            Change cover
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => setDraft(position)}
            className={buttonClass}
          >
            Reposition
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={onRemove}
            className={buttonClass}
          >
            Remove
          </button>
        </div>
      )}
    </div>
  )
}
