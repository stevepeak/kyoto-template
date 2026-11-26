'use client'

import { useEffect, useMemo, useRef } from 'react'

import { ballHits, lineAt, type Timeline } from '@/lib/songbook/timeline'

import { KaraokeBall } from './karaoke-ball'
import { KaraokeLine, POSITION_ATTR } from './karaoke-line'
import { KaraokeNowChord } from './karaoke-now-chord'
import { usePlayGesture } from './use-play-gesture'
import { usePlayback } from './use-playback'

interface KaraokeViewProps {
  timeline: Timeline
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  capo: number
}

/** Sing along: the lyrics large, a ball bouncing over each syllable on its
 * beat, and the line being sung kept in view. Nothing here is edited. */
export function KaraokeView({ timeline, capo }: KaraokeViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const syllablesRef = useRef(new Map<string, HTMLElement>())
  const linesRef = useRef(new Map<number, HTMLElement>())
  const hits = useMemo(() => ballHits(timeline), [timeline])

  const gesture = usePlayGesture({
    positionAt: ({ target }) => {
      const at = target
        .closest(`[${CSS.escape(POSITION_ATTR)}]`)
        ?.getAttribute(POSITION_ATTR)
      return at ? Number(at) : null
    },
  })

  // Keep the line being sung in view while playing.
  const activeLine = usePlayback(({ state, position }) => {
    if (!state.isPlaying) return null
    const timed = lineAt({ timeline, position })?.timed
    return timed ? timeline.lines.indexOf(timed) : null
  })
  useEffect(() => {
    if (activeLine === null) return
    linesRef.current
      .get(activeLine)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeLine])

  if (timeline.lines.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        Write some lyrics in Chords to sing along to them here.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <KaraokeNowChord timeline={timeline} capo={capo} />
      <div ref={containerRef} className="relative select-none" {...gesture}>
        <KaraokeBall
          hits={hits}
          syllablesRef={syllablesRef}
          containerRef={containerRef}
        />
        {timeline.lines.map((timed, index) => (
          <div
            key={timed.line.id}
            ref={(el) => {
              if (el) linesRef.current.set(index, el)
              else linesRef.current.delete(index)
            }}
          >
            <KaraokeLine
              timed={timed}
              capo={capo}
              syllableRef={(key, el) => {
                if (el) syllablesRef.current.set(key, el)
                else syllablesRef.current.delete(key)
              }}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Double-click a word to sing from there · double-click and drag to loop a
        stretch
      </p>
    </div>
  )
}
