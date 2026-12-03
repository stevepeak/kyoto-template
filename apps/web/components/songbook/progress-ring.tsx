import type { ReactElement } from 'react'

type ProgressRingProps = {
  readonly done: number
  readonly total: number
  /** Diameter in px. */
  readonly size?: number
  /** Shows the percentage in the middle; needs a size of about 32+. */
  readonly showLabel?: boolean
}

/** A circle that fills as an event's to-dos get done; green when all are. */
export function ProgressRing({
  done,
  total,
  size = 20,
  showLabel = false,
}: ProgressRingProps): ReactElement {
  const fraction = total === 0 ? 0 : done / total
  const percent = Math.round(fraction * 100)
  const stroke = Math.max(2, size / 8)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const isComplete = total > 0 && done === total

  return (
    <span
      role="img"
      aria-label={`${done} of ${total} to-dos done`}
      title={`${done} of ${total} done`}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className={`transition-[stroke-dashoffset] duration-300 ${
            isComplete ? 'stroke-emerald-500' : 'stroke-primary'
          } ${fraction === 0 ? 'opacity-0' : ''}`}
        />
      </svg>
      {showLabel ? (
        <span className="absolute text-[10px] font-medium text-foreground tabular-nums">
          {percent}%
        </span>
      ) : null}
    </span>
  )
}
