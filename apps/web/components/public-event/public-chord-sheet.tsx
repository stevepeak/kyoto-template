import type { ReactElement } from 'react'

import { capoShape } from '@/lib/songbook/chords'
import type { LyricSheet } from '@/lib/songbook/lyrics'
import { runRows, type SegStyle } from '@/lib/songbook/print-text'

type PublicChordSheetProps = {
  readonly sheet: LyricSheet
  /** Chords show as the guitar shapes for this capo; 0 as they sound. */
  readonly capo: number
  readonly showChords: boolean
  readonly showPronunciation: boolean
}

const SEG_CLASS: Record<SegStyle, string> = {
  chord: 'font-bold text-chord',
  pronunciation: 'text-muted-foreground italic',
  note: 'text-muted-foreground',
  muted: 'text-muted-foreground/50',
}

/**
 * The lyrics with chords over their syllables, read-only, laid out as the
 * print is: monospace, chords spread so they never touch, a section's label
 * before the line it starts.
 */
export function PublicChordSheet({
  sheet,
  capo,
  showChords,
  showPronunciation,
}: PublicChordSheetProps): ReactElement {
  if (sheet.lines.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
        No lyrics yet.
      </p>
    )
  }
  const shown = {
    chordName: (name: string) => capoShape({ name, capo }),
    showChords,
    showWords: true,
    showPronunciation,
    showAlt: true,
    showNotes: true,
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border px-4 py-3 font-mono text-sm leading-6">
      {sheet.lines.map((line) => {
        const rows = runRows({
          run: [{ lines: [line], times: 1 }],
          shown,
          join: false,
          widthCh: 0,
        })
        return (
          <div key={line.id}>
            {line.section ? (
              <p className="mt-4 mb-1 font-sans text-xs font-semibold tracking-wide text-muted-foreground uppercase first:mt-0">
                {line.section}
              </p>
            ) : null}
            {rows.length === 0 ? (
              // A blank line between verses.
              <div className="h-6" aria-hidden="true" />
            ) : (
              rows.map((row, index) => (
                <div
                  key={`${row.kind}-${index}`}
                  className="whitespace-pre"
                  // Chords and pronunciation would garble the words read aloud.
                  aria-hidden={
                    row.kind === 'chords' || row.kind === 'pronunciation'
                      ? true
                      : undefined
                  }
                >
                  {row.segs.map((seg, segIndex) => (
                    <span
                      key={segIndex}
                      className={seg.style ? SEG_CLASS[seg.style] : undefined}
                    >
                      {seg.text}
                    </span>
                  ))}
                </div>
              ))
            )}
          </div>
        )
      })}
    </div>
  )
}
