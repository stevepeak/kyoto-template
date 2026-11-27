import type { ReactElement } from 'react'

const SIZES = {
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-24 w-24 text-2xl',
} as const

type ArtistAvatarProps = {
  readonly name: string
  readonly photoUrl: string | null
  readonly size: keyof typeof SIZES
}

/** Up to two initials, e.g. "Ravi Shankar" → "RS". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

/** An artist's photo, or their initials on a tint when there's none. */
export function ArtistAvatar({
  name,
  photoUrl,
  size,
}: ArtistAvatarProps): ReactElement {
  const box = `${SIZES[size]} shrink-0 rounded-full`
  if (photoUrl) {
    return <img src={photoUrl} alt="" className={`${box} object-cover`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`${box} inline-flex items-center justify-center bg-primary/10 font-medium text-primary`}
    >
      {initials(name) || '?'}
    </span>
  )
}
