import { Check } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/**
 * One step in the flyer guide: ticked once it's done, numbered until then.
 * `isDone: null` is a step the app can't check, e.g. connecting Claude.
 */
export function FlyerGuideStep({
  number,
  isDone,
  children,
}: {
  number: number
  isDone: boolean | null
  children: ReactNode
}): ReactElement {
  return (
    <li className="flex gap-2.5 text-sm">
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
          isDone
            ? 'bg-emerald-600 text-white'
            : 'border border-border text-muted-foreground'
        }`}
        aria-label={isDone ? 'Done' : isDone === false ? 'To do' : undefined}
      >
        {isDone ? <Check className="h-3 w-3" aria-hidden="true" /> : number}
      </span>
      <div className="min-w-0 text-muted-foreground [&_a]:text-primary [&_a]:underline-offset-2 [&_a:hover]:underline [&_strong]:font-medium [&_strong]:text-foreground">
        {children}
      </div>
    </li>
  )
}
