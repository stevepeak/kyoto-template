import { peaks } from '@/lib/songbook/sample-audio'

/** How many bars the waveform is drawn with. */
const BARS = 240

interface WaveformProps {
  samples: Float32Array
  /** The kept part, as fractions 0–1; the rest is dimmed. */
  start: number
  end: number
}

/** A recording's loudness over time, scaled to fill its box. */
export function Waveform({ samples, start, end }: WaveformProps) {
  const levels = peaks({ samples, buckets: BARS })
  const loudest = Math.max(0.01, ...levels)
  return (
    <svg
      viewBox={`0 0 ${BARS} 100`}
      preserveAspectRatio="none"
      className="h-full w-full"
      aria-hidden="true"
    >
      {levels.map((level, i) => {
        const height = Math.max(1, (level / loudest) * 96)
        const isKept = i / BARS >= start && i / BARS < end
        return (
          <rect
            key={i}
            x={i + 0.15}
            y={50 - height / 2}
            width={0.7}
            height={height}
            className={
              isKept ? 'fill-primary' : 'fill-muted-foreground opacity-30'
            }
          />
        )
      })}
    </svg>
  )
}
