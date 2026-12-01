'use client'

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Play } from 'lucide-react'
import type { ReactNode } from 'react'

import {
  type GuideStep,
  Key,
  PopoverGuide,
} from '@/components/guide/guide-card'

/** Ticks for one bar of four beats, like the ruler over each line. */
function Ruler({ beats = 4 }: { beats?: number }): ReactNode {
  return (
    <div className="flex border-b border-border pb-0.5 font-mono text-[9px] leading-3 text-muted-foreground">
      {Array.from({ length: beats }, (_, i) => (
        <span key={i} className="flex-1 border-l border-border pl-0.5">
          {i + 1}
        </span>
      ))}
    </div>
  )
}

/** A word or chord as it sits on the grid. */
function Chip(args: {
  children: ReactNode
  isChord?: boolean
  isActive?: boolean
}): ReactNode {
  return (
    <span
      className={`inline-flex h-4 items-center rounded px-1 text-[10px] leading-none ${
        args.isChord ? 'font-semibold text-chord' : 'text-foreground'
      } ${args.isActive ? 'ring-1 ring-blue-500' : 'bg-muted'}`}
    >
      {args.children}
    </span>
  )
}

const MoveGraphic = (
  <div className="space-y-1.5">
    <Ruler />
    <div className="flex items-center gap-1">
      <Chip>Om</Chip>
      <ArrowRight className="size-3 text-blue-500" />
      <Chip isActive>na</Chip>
      <Chip>mah</Chip>
    </div>
    <div className="flex items-center gap-1">
      <Chip isChord>G</Chip>
      <span className="flex-1" />
      <Chip isChord>C</Chip>
    </div>
  </div>
)

const PickupGraphic = (
  <div className="flex gap-1">
    <div className="flex-1 space-y-1.5">
      <Ruler beats={2} />
      <div className="flex justify-end">
        <Chip isActive>It</Chip>
      </div>
    </div>
    <div className="flex-1 space-y-1.5 border-l-2 border-blue-300 pl-1 dark:border-blue-700">
      <Ruler beats={2} />
      <div className="flex items-center gap-1">
        <ArrowLeft className="size-3 text-blue-500" />
        <Chip>was</Chip>
      </div>
    </div>
  </div>
)

const StrumGraphic = (
  <div className="space-y-1.5">
    <Ruler />
    <div className="flex">
      <Chip isChord>G</Chip>
    </div>
    <div className="flex text-blue-600 dark:text-blue-400">
      {[ArrowDown, ArrowUp, ArrowDown, ArrowUp].map((Icon, i) => (
        <span key={i} className="flex-1">
          <Icon className="size-3" />
        </span>
      ))}
    </div>
  </div>
)

const SplitGraphic = (
  <div className="space-y-2">
    <Ruler />
    <div className="flex items-center gap-1">
      <Chip isActive>shivaya</Chip>
    </div>
    <div className="flex items-center gap-1">
      <Chip>shi</Chip>
      <Chip>va</Chip>
      <Chip>ya</Chip>
    </div>
  </div>
)

const BarGraphic = (
  <div className="space-y-2">
    <div className="flex gap-1">
      <div className="flex-1 space-y-1.5">
        <Ruler beats={2} />
        <Chip>Om</Chip>
      </div>
      <div className="flex-1 space-y-1.5 rounded-sm border border-dashed border-blue-400 px-0.5">
        <Ruler beats={2} />
      </div>
    </div>
    <div className="flex items-center gap-1">
      <span className="h-px flex-1 bg-border" />
      <span className="rounded border border-border px-1 text-[9px] text-muted-foreground">
        − bar
      </span>
      <span className="rounded border border-blue-400 px-1 text-[9px] text-blue-700 dark:text-blue-300">
        + bar
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  </div>
)

const PlayGraphic = (
  <div className="space-y-1.5">
    <div className="relative">
      <Ruler />
      <span className="absolute inset-y-0 right-1/4 left-1/4 rounded-sm bg-blue-500/20" />
    </div>
    <div className="flex items-center gap-1">
      <Play className="size-3 fill-blue-500 text-blue-500" />
      <Chip>Om</Chip>
      <Chip isActive>na</Chip>
      <Chip>mah</Chip>
    </div>
  </div>
)

const STEPS: GuideStep[] = [
  {
    title: 'Drag to place on the beat',
    body: (
      <>
        Drag a word or chord along the count, or nudge it with the arrow keys.
        What it reaches is pushed along. Hold <Key>⇧</Key> to move the rest of
        the line with it from the start.
      </>
    ),
    graphic: MoveGraphic,
  },
  {
    title: 'Pickups start early',
    body: 'Drag a line’s first word back into the line before, and it’s sung there while staying part of its own line.',
    graphic: PickupGraphic,
  },
  {
    title: 'Click to strum',
    body: 'Click under a chord to strum down, again for up. Turn Strums off to hide them; they stay in the song.',
    graphic: StrumGraphic,
  },
  {
    title: 'Split a word into syllables',
    body: (
      <>
        Double-click a word or press <Key>Enter</Key> to split it, so each
        syllable gets its own beat. <Key>⌫</Key> joins it back.
      </>
    ),
    graphic: SplitGraphic,
  },
  {
    title: 'Grow or shrink a line',
    body: 'Hover a bar line for + to add a bar there, then drag words into the new room. Hover an empty bar to remove it. The song’s end grows as you push words past it, and loses its empty bars.',
    graphic: BarGraphic,
  },
  {
    title: 'Play and loop',
    body: (
      <>
        <Key>Space</Key> plays. Double-click the count to play from there; drag
        along it to loop a stretch. <Key>⌘Z</Key> undoes, <Key>⇧⌘Z</Key> redoes.
      </>
    ),
    graphic: PlayGraphic,
  },
]

/** How to place words, chords and strums in the rhythm editor. */
export function RhythmGuide(): ReactNode {
  return <PopoverGuide id="rhythm" label="Placing on the beat" steps={STEPS} />
}
