import type { ReactElement } from 'react'

import { secondaryButtonClass } from '@/components/settings/styles'

type SaveStatusProps = {
  /** Why the page can't be saved yet, e.g. it has no title. */
  readonly problem: string | null
  readonly hasFailed: boolean
  /** The form Retry submits, when the bar isn't inside it. */
  readonly form?: string
}

/**
 * The page bar's autosave problems — nothing while saves go through. A failed
 * save can be retried: the button submits the surrounding form (or `form`).
 */
export function SaveStatus({
  problem,
  hasFailed,
  form,
}: SaveStatusProps): ReactElement | null {
  if (problem) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 text-sm text-amber-700 dark:text-amber-400">
        Not saved · {problem}
      </span>
    )
  }
  if (hasFailed) {
    return (
      <button type="submit" form={form} className={secondaryButtonClass}>
        Couldn’t save · Retry
      </button>
    )
  }
  return null
}
