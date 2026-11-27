'use client'

import { type PointerEvent, type RefObject, useState } from 'react'

/** Where a chord is being dragged to. */
export type ChordDrop = { chordId: string; lineId: string; at: number }

/** Below this many pixels of movement a press is a click, not a drag. */
const DRAG_THRESHOLD = 4

/** Lyric lines mark themselves with this so a drop can find its line. */
export const LINE_ATTR = 'data-lyric-line'

/** The character column under `clientX` within a line element. */
export function columnAt(args: {
  line: HTMLElement
  clientX: number
  charWidth: number
}): number {
  const rect = args.line.getBoundingClientRect()
  const last = Math.max(0, Math.floor(rect.width / args.charWidth) - 1)
  const column = Math.round((args.clientX - rect.left) / args.charWidth)
  return Math.min(last, Math.max(0, column))
}

/**
 * Pointer-driven chord dragging across lyric lines, snapped to characters.
 * `drag` is the live drop target, for previewing; `onDrop` commits it and
 * `onClick` fires when the chord was pressed without moving.
 */
export function useChordDrag(args: {
  measureRef: RefObject<HTMLElement | null>
  onDrop: (drop: ChordDrop) => void
  onClick: (chordId: string) => void
}): {
  drag: ChordDrop | null
  startDrag: (event: PointerEvent<HTMLElement>, chordId: string) => void
} {
  const [drag, setDrag] = useState<ChordDrop | null>(null)

  const startDrag = (event: PointerEvent<HTMLElement>, chordId: string) => {
    if (event.button !== 0) return
    event.preventDefault()
    const chip = event.currentTarget
    const charWidth = args.measureRef.current?.getBoundingClientRect().width
    if (!charWidth) return

    // Keep the chord's left edge where it was relative to the pointer.
    const grab = event.clientX - chip.getBoundingClientRect().left
    const startX = event.clientX
    const startY = event.clientY
    let target: ChordDrop | null = null

    // The preview re-renders the chip, which can move or replace its element
    // and so drop pointer capture; the drag follows the pointer on the window.
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      if (
        !target &&
        Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_THRESHOLD
      ) {
        return
      }
      const line = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((el) => el.closest<HTMLElement>(`[${CSS.escape(LINE_ATTR)}]`))
        .find(Boolean)
      const lineId = line?.getAttribute(LINE_ATTR)
      if (!line || !lineId) return
      target = {
        chordId,
        lineId,
        at: columnAt({ line, clientX: e.clientX - grab, charWidth }),
      }
      setDrag(target)
    }
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      setDrag(null)
      if (e.type === 'pointercancel') return
      if (target) args.onDrop(target)
      else args.onClick(chordId)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return { drag, startDrag }
}
