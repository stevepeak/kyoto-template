'use client'

import { type PointerEvent, useRef } from 'react'

import { loopBetween } from '@/lib/songbook/timeline'

import { usePlaybackStore } from './use-playback'

/** Two presses this close in time and space are a double press. */
const DOUBLE_MS = 400
const DOUBLE_PX = 10
/** Moving this far after a press makes it a loop drag. */
const DRAG_PX = 6

/** Where in the song a point on the chart is, or null if it's off the song. */
export type PositionAt = (args: {
  clientX: number
  target: Element
}) => number | null

/**
 * Seeking and looping by pointer, alongside editing: a double press plays from
 * the spot pressed, and a double press dragged plays the stretch between on a
 * loop, shown as it's dragged. Single presses are left alone for the chart's
 * own editing, unless `canDragLoop` says one may drag a loop too.
 */
export function usePlayGesture(args: {
  /** Whether a press on `target` may start a seek; the rest keep theirs. */
  canStart?: (target: Element) => boolean
  /** Whether a single press on `target` may drag out a loop, e.g. on a
   * ruler where it has nothing else to do. */
  canDragLoop?: (target: Element) => boolean
  positionAt: PositionAt
}): { onPointerDown: (event: PointerEvent<HTMLElement>) => void } {
  const store = usePlaybackStore()
  const lastRef = useRef<{ time: number; x: number; y: number } | null>(null)

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !(event.target instanceof Element)) return
    const last = lastRef.current
    const isDouble =
      last !== null &&
      event.timeStamp - last.time < DOUBLE_MS &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < DOUBLE_PX
    lastRef.current = isDouble
      ? null
      : { time: event.timeStamp, x: event.clientX, y: event.clientY }
    if (args.canStart && !args.canStart(event.target)) return
    if (!isDouble && !args.canDragLoop?.(event.target)) return

    const from = args.positionAt({
      clientX: event.clientX,
      target: event.target,
    })
    if (from === null) return
    const startX = event.clientX
    const startY = event.clientY
    let to: number | null = null

    const move = (e: globalThis.PointerEvent) => {
      if (
        to === null &&
        Math.hypot(e.clientX - startX, e.clientY - startY) < DRAG_PX
      ) {
        return
      }
      const target = document.elementFromPoint(e.clientX, e.clientY)
      const position = target
        ? args.positionAt({ clientX: e.clientX, target })
        : null
      if (position === null) return
      to = position
      store.setSelecting(loopBetween({ a: from, b: to }))
      // A dragged loop shouldn't also select the words under it.
      window.getSelection()?.removeAllRanges()
    }
    const up = (e: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      store.setSelecting(null)
      if (e.type === 'pointercancel') return
      if (to !== null) store.setLoop(loopBetween({ a: from, b: to }))
      else if (isDouble) store.playFrom(from)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return { onPointerDown }
}
