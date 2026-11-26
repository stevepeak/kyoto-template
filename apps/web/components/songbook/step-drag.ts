import type { PointerEvent } from 'react'

import { LINE_STEPS } from '@/lib/songbook/rhythm'

/** Below this many pixels of movement a press is a click, not a drag. */
const DRAG_THRESHOLD = 4

/**
 * Drags a syllable or chord sideways along a line's grid of 16ths. `onMove`
 * gets how many 16ths it has moved from where it started, whether Shift is
 * held, and an id for this drag, so undo can take it whole.
 */
export function startStepDrag(args: {
  event: PointerEvent<HTMLElement>
  /** The line's grid, LINE_STEPS columns wide, to size a 16th. */
  grid: HTMLElement | null
  onMove: (move: { delta: number; ripple: boolean; dragId: string }) => void
}): void {
  const { event, grid } = args
  if (event.button !== 0 || !grid) return
  const cell = grid.getBoundingClientRect().width / LINE_STEPS
  if (!cell) return

  const startX = event.clientX
  const dragId = `${event.pointerId}:${event.timeStamp}`
  let isDragging = false
  let lastDelta: number | null = null

  // Moving re-renders the chip into another cell, which can replace its
  // element, so the drag follows the pointer on the window instead.
  const move = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== event.pointerId) return
    const dx = e.clientX - startX
    if (!isDragging && Math.abs(dx) < DRAG_THRESHOLD) return
    isDragging = true
    const delta = Math.round(dx / cell)
    if (delta === lastDelta) return
    lastDelta = delta
    args.onMove({ delta, ripple: e.shiftKey, dragId })
  }
  const up = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== event.pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
