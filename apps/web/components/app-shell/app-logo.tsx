import type { ReactElement } from 'react'

interface AppLogoProps {
  className?: string
}

// The 7 svaras at a glance — the full 22 ticks don't fit at icon size.
const BARS = [10, 6, 14, 8, 18, 10, 14]

/** The app mark: svara bars in gold on indigo. Mirrors `app/icon.svg`. */
export function AppLogo({ className }: AppLogoProps): ReactElement {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#15172E" />
      {BARS.map((height, i) => (
        <rect
          key={i}
          x={5 + i * 3.25}
          y={24 - height}
          width="2"
          height={height}
          rx="1"
          fill="#F0B54A"
        />
      ))}
    </svg>
  )
}
