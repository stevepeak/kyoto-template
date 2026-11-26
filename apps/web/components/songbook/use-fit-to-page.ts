'use client'

import { type RefObject, useLayoutEffect, useRef, useState } from 'react'

/** Below this the print is too small to read, so it stops shrinking. */
const MIN_ZOOM = 0.3
/** Halvings of the zoom range; 8 lands within half a percent. */
const STEPS = 8

type Fit = { zoom: number; overflows: boolean }

/**
 * Shrinks `content` (with CSS `zoom`, so it reflows: wider lines, rebalanced
 * columns) until it's no taller than `frame`, a fixed-height page. Refits
 * whenever the content's size changes, e.g. when a part is switched off.
 * `measure` wraps `content` unzoomed, so its height is the zoomed height.
 */
export function useFitToPage(args: { isOn: boolean; deps: unknown }): {
  frameRef: RefObject<HTMLDivElement | null>
  measureRef: RefObject<HTMLDivElement | null>
  contentRef: RefObject<HTMLDivElement | null>
  fit: Fit
} {
  const frameRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<Fit>({ zoom: 1, overflows: false })
  const { isOn, deps } = args

  useLayoutEffect(() => {
    const frame = frameRef.current
    const measure = measureRef.current
    const content = contentRef.current
    if (!frame || !measure || !content) return
    if (!isOn) {
      content.style.zoom = ''
      return
    }

    const fits = (zoom: number) => {
      content.style.zoom = String(zoom)
      return measure.offsetHeight <= frame.clientHeight
    }
    const refit = () => {
      if (fits(1)) return setFit({ zoom: 1, overflows: false })
      let lo = MIN_ZOOM
      let hi = 1
      for (let i = 0; i < STEPS; i++) {
        const mid = (lo + hi) / 2
        if (fits(mid)) lo = mid
        else hi = mid
      }
      setFit({ zoom: lo, overflows: !fits(lo) })
    }

    refit()
    // Zooming resizes `content` too; refitting a frame later, outside the
    // observer's callback, keeps that from counting as a resize loop. The
    // refit lands on the same zoom, so it settles.
    let frameId = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(refit)
    })
    observer.observe(content)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frameId)
    }
  }, [isOn, deps])

  return { frameRef, measureRef, contentRef, fit }
}
