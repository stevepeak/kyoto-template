import type { ReactElement } from 'react'

type ContactIconProps = {
  /** Where the icon goes when there's something to contact; else it's inert. */
  readonly href: string | null
  readonly label: string
  readonly children: ReactElement
}

/** The icon before a contact field — a mailto/tel link once it's filled in. */
export function ContactIcon({
  href,
  label,
  children,
}: ContactIconProps): ReactElement {
  if (!href) {
    return <span className="px-1 text-muted-foreground/60">{children}</span>
  }
  return (
    <a
      href={href}
      aria-label={label}
      className="rounded-md px-1 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {children}
    </a>
  )
}
