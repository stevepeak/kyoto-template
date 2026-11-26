'use client'

import { type RefObject, useEffect, useRef } from 'react'

import { type BallHit, ballAt } from '@/lib/songbook/timeline'

import { usePlaybackStore } from './use-playback'

interface KaraokeBallProps {
  hits: BallHit[]
  /** The syllables it lands on, by key, and the box they're measured in. */
  syllablesRef: RefObject<Map<string, HTMLElement>>
  containerRef: RefObject<HTMLElement | null>
}

const BALL_PX = 12

/** Where the ball sits over a syllable: centred, just above it and its
 * chords. */
function spotOver(args: { el: HTMLElement | undefined; box: DOMRect }) {
  if (!args.el) return null
  const rect = args.el.getBoundingClientRect()
  return {
    x: rect.left - args.box.left + rect.width / 2,
    y: rect.top - args.box.top - BALL_PX,
  }
}

/** A ball bouncing from syllable to syllable in time, landing on each as
 * it's sung, and on the beat in place through rests. It's moved every frame
 * straight on the DOM, so the song doesn't re-render to animate it. */
export function KaraokeBall({
  hits,
  syllablesRef,
  containerRef,
}: KaraokeBallProps) {
  const store = usePlaybackStore()
  const ballRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const place = () => {
      const ball = ballRef.current
      const container = containerRef.current
      if (!ball || !container) return
      const at = store.getState().isStarted
        ? ballAt({ hits, position: store.getPosition() })
        : null
      const box = container.getBoundingClientRect()
      const from = at
        ? spotOver({ el: syllablesRef.current.get(at.from.key), box })
        : null
      const to = at
        ? (spotOver({ el: syllablesRef.current.get(at.to.key), box }) ?? from)
        : null
      if (!at || !from || !to) {
        ball.style.opacity = '0'
        return
      }
      // A higher arc for a longer jump, kept within the line spacing.
      const height = Math.min(
        36,
        10 + (at.to.position - at.from.position) * 2.5,
      )
      const x = from.x + (to.x - from.x) * at.t
      const y = from.y + (to.y - from.y) * at.t - height * 4 * at.t * (1 - at.t)
      ball.style.opacity = '1'
      ball.style.transform = `translate(${x - BALL_PX / 2}px, ${y}px)`
    }
    place()
    return store.subscribe(place)
  }, [store, hits, syllablesRef, containerRef])

  return (
    <span
      ref={ballRef}
      aria-hidden="true"
      style={{ width: BALL_PX, height: BALL_PX, opacity: 0 }}
      className="pointer-events-none absolute top-0 left-0 z-10 rounded-full bg-amber-500 shadow-md shadow-amber-500/40"
    />
  )
}
