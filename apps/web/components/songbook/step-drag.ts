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

  const chip = event.currentTarget
  const startX = event.clientX
  const dragId = `${event.pointerId}:${event.timeStamp}`
  let isDragging = false
  let lastDelta: number | null = null
  chip.setPointerCapture(event.pointerId)

  const move = (e: globalThis.PointerEvent) => {
    const dx = e.clientX - startX
    if (!isDragging && Math.abs(dx) < DRAG_THRESHOLD) return
    isDragging = true
    const delta = Math.round(dx / cell)
    if (delta === lastDelta) return
    lastDelta = delta
    args.onMove({ delta, ripple: e.shiftKey, dragId })
  }
  const up = () => {
    chip.removeEventListener('pointermove', move)
    chip.removeEventListener('pointerup', up)
    chip.removeEventListener('pointercancel', up)
  }
  chip.addEventListener('pointermove', move)
  chip.addEventListener('pointerup', up)
  chip.addEventListener('pointercancel', up)
}
