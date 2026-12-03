import type { ReactElement, ReactNode } from 'react'

/** One part of the brand kit (fonts, logos, …): a heading, a hint and an action. */
export function BrandKitPart({
  title,
  hint,
  action,
  children,
}: {
  title: string
  hint: string
  action?: ReactNode
  children: ReactNode
}): ReactElement {
  return (
    <section>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-500">{hint}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
