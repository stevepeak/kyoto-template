export type SetupProgress = { done: number; total: number }

/** A small ring that fills as setup items get done. */
export function ProgressCircle({ done, total }: SetupProgress) {
  const radius = 6
  const circumference = 2 * Math.PI * radius
  const fraction = total === 0 ? 1 : done / total
  return (
    <span
      className="ml-auto flex items-center gap-1 text-xs text-gray-400"
      title={`${done} of ${total} done`}
    >
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="8"
          cy="8"
          r={radius}
          fill="none"
          strokeWidth="2"
          className="stroke-gray-200"
        />
        <circle
          cx="8"
          cy="8"
          r={radius}
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className={fraction === 1 ? 'stroke-green-500' : 'stroke-gray-900'}
        />
      </svg>
      <span className="sr-only">
        {done} of {total} done
      </span>
    </span>
  )
}
