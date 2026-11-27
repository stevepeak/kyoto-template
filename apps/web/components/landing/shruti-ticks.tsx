import { BRAND_COLORS, SHRUTI_TICKS } from '@/lib/brand'

const SVARA_NAMES = ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni']

const SIZES = {
  sm: { width: 3, gap: 3, svara: 10, base: 4, step: 1 },
  lg: { width: 12, gap: 4, svara: 110, base: 36, step: 12 },
} as const

/** The mark: 22 shrutis as ticks, the 7 svaras standing tall in gold. */
export function ShrutiTicks({
  size = 'sm',
  labels = false,
}: {
  size?: keyof typeof SIZES
  /** Name the svaras under their ticks (large size). */
  labels?: boolean
}) {
  const s = SIZES[size]
  let svaraIndex = 0
  return (
    <span
      aria-hidden="true"
      className={
        size === 'lg' ? 'flex items-end justify-between' : 'flex items-end'
      }
      style={{ gap: s.gap }}
    >
      {SHRUTI_TICKS.map((isSvara, i) => {
        const label = isSvara ? SVARA_NAMES[svaraIndex++] : ''
        return (
          <span
            key={i}
            className="flex min-w-0 flex-1 flex-col items-center gap-2.5"
          >
            <span
              className="block w-full rounded-full"
              style={{
                maxWidth: s.width,
                minWidth: size === 'sm' ? s.width : undefined,
                height: isSvara ? s.svara : s.base + (i % 3) * s.step,
                background: isSvara ? BRAND_COLORS.gold : BRAND_COLORS.dim,
              }}
            />
            {labels && (
              <span className="text-primary h-3.5 text-xs leading-3.5 font-bold">
                {label}
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
