import type { ReactNode } from 'react'

/** Two panels: short statements on the left, what it looks like on the right. */
export function FeatureRow({
  id,
  number,
  eyebrow,
  title,
  statements,
  children,
}: {
  id: string
  number: string
  eyebrow: string
  title: string
  statements: readonly string[]
  /** The mock — decorative, so it's hidden from assistive tech. */
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className="border-border flex scroll-mt-8 flex-col gap-10 border-t py-16 lg:flex-row lg:items-center lg:gap-12 lg:py-20"
    >
      <div className="flex flex-col gap-5 lg:w-[34%] lg:shrink-0">
        <p className="text-primary text-sm font-bold tracking-[0.14em] uppercase">
          {number} · {eyebrow}
        </p>
        <h2 className="font-(family-name:--font-display) text-[32px] leading-[1.08] font-bold lg:text-[44px]">
          {title}
        </h2>
        <ul className="flex flex-col gap-3.5">
          {statements.map((statement) => (
            <li key={statement} className="flex items-baseline gap-3.5">
              <span
                aria-hidden="true"
                className="bg-primary h-4 w-1.5 shrink-0 rounded-full"
              />
              <span className="text-lg leading-snug">{statement}</span>
            </li>
          ))}
        </ul>
      </div>
      <div
        aria-hidden="true"
        className="bg-card border-border min-w-0 flex-1 overflow-hidden rounded-[28px] border"
      >
        {children}
      </div>
    </section>
  )
}
