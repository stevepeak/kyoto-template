import type { ReactElement } from 'react'

import type { LinkSpec } from '@/components/songbook/link-pills'

type StaticLinkPillsProps<F extends string> = {
  readonly specs: readonly LinkSpec<F>[]
  readonly values: Readonly<Record<F, string | null>>
  /** Shown in place of a link type's name on an untitled pill. */
  readonly labels?: Partial<Record<F, string>>
}

/** Links as read-only pills, each opening in a new tab; unset ones hidden. */
export function StaticLinkPills<F extends string>({
  specs,
  values,
  labels = {},
}: StaticLinkPillsProps<F>): ReactElement | null {
  const links = specs
    .filter((spec) => values[spec.field])
    .map((spec) => {
      const title = spec.titleField ? values[spec.titleField] : null
      return {
        spec,
        url: values[spec.field] ?? '',
        label: title ?? labels[spec.field] ?? spec.name,
      }
    })
  if (links.length === 0) return null
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(({ spec: { field, name, Logo, color }, url, label }) => (
        <a
          key={field}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          title={label === name ? name : undefined}
          className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-sm text-foreground hover:bg-muted/70"
        >
          <Logo className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
          {label}
        </a>
      ))}
    </div>
  )
}
