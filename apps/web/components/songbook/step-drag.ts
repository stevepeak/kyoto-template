import type { PointerEvent } from 'react'

/** Below this many pixels of movement a press is a click, not a drag. */
const DRAG_THRESHOLD = 4

/**
 * Drags a syllable or chord along its line's 16ths, which may wrap over
 * several rows of the Beats view. `stepAt` says which 16th of the line is
 * nearest a point, or null when there's none. `onMove` gets how many 16ths it has
 * moved from where it started, whether Shift is held, and an id for this
 * drag, so undo can take it whole.
 */
export function startStepDrag(args: {
  event: PointerEvent<HTMLElement>
  stepAt: (point: { x: number; y: number }) => number | null
  onMove: (move: { delta: number; ripple: boolean; dragId: string }) => void
  /** The press became a drag, and later ended. */
  onDragChange?: (isDragging: boolean) => void
}): void {
  const { event } = args
  if (event.button !== 0) return
  const startStep = args.stepAt({ x: event.clientX, y: event.clientY })
  if (startStep === null) return

  const startX = event.clientX
  const startY = event.clientY
  const dragId = `${event.pointerId}:${event.timeStamp}`
  let isDragging = false
  let lastDelta: number | null = null

  // Moving re-renders the chip into another cell, which can replace its
  // element, so the drag follows the pointer on the window instead.
  const move = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== event.pointerId) return
    const distance = Math.hypot(e.clientX - startX, e.clientY - startY)
    if (!isDragging && distance < DRAG_THRESHOLD) return
    if (!isDragging) {
      isDragging = true
      args.onDragChange?.(true)
    }
    const step = args.stepAt({ x: e.clientX, y: e.clientY })
    if (step === null) return
    const delta = step - startStep
    if (delta === lastDelta) return
    lastDelta = delta
    args.onMove({ delta, ripple: e.shiftKey, dragId })
  }
  const up = (e: globalThis.PointerEvent) => {
    if (e.pointerId !== event.pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    if (isDragging) args.onDragChange?.(false)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
