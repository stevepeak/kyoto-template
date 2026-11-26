import { Check, Loader2 } from 'lucide-react'
import type { ReactElement } from 'react'

import { secondaryButtonClass } from '@/components/settings/styles'

type SaveStatusProps = {
  readonly isDirty: boolean
  /** Why the page can't be saved yet, e.g. it has no title. */
  readonly problem: string | null
  readonly hasFailed: boolean
}

/**
 * The page bar's autosave state. A failed save can be retried: the button
 * submits the surrounding form.
 */
export function SaveStatus({
  isDirty,
  problem,
  hasFailed,
}: SaveStatusProps): ReactElement {
  const className =
    'inline-flex items-center gap-1.5 px-2 text-sm text-muted-foreground'
  if (problem) {
    return (
      <span className={`${className} text-amber-700 dark:text-amber-400`}>
        Not saved · {problem}
      </span>
    )
  }
  if (hasFailed) {
    return (
      <button type="submit" className={secondaryButtonClass}>
        Couldn’t save · Retry
      </button>
    )
  }
  if (isDirty) {
    return (
      <span className={className}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Saving…
      </span>
    )
  }
  return (
    <span className={className}>
      <Check className="h-4 w-4" aria-hidden="true" />
      Saved
    </span>
  )
}
