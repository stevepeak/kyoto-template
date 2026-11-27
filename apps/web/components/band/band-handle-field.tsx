'use client'

import { Check, X } from 'lucide-react'
import {
  type ReactElement,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react'

import { bandOrigin } from '@/lib/band-host'
import { trpc } from '@/lib/trpc'

type BandHandleFieldProps = {
  readonly value: string
  readonly onChange: (handle: string) => void
  /** Called with whether `value` can be taken, once the server says. */
  readonly onAvailability?: (isAvailable: boolean) => void
  /** The band's current handle, which counts as available (settings). */
  readonly current?: string
  readonly inputClassName: string
  readonly id?: string
}

function subscribeNever(): () => void {
  return () => {}
}

/** Waits for typing to pause before asking the server. */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

/**
 * The band's handle — its subdomain — with the address it gives and whether
 * it's free. Lowercases as you type.
 */
export function BandHandleField({
  value,
  onChange,
  onAvailability,
  current,
  inputClassName,
  id = 'band-handle',
}: BandHandleFieldProps): ReactElement {
  const origin = useSyncExternalStore(
    subscribeNever,
    () => window.location.origin,
    () => null,
  )
  const handle = useDebounced(value.trim().toLowerCase(), 300)
  const isCurrent = current !== undefined && handle === current
  const check = trpc.site.handleAvailable.useQuery(
    { handle },
    { enabled: handle.length > 0 && !isCurrent },
  )
  const isAvailable = isCurrent || check.data?.isAvailable === true
  // Settled once typing has paused and the server has answered for it.
  const isSettled =
    handle === value &&
    (isCurrent || (check.data?.handle === handle && !check.isFetching))
  useEffect(() => {
    if (isSettled) onAvailability?.(isAvailable)
  }, [isSettled, isAvailable, onAvailability])

  return (
    <div className="flex flex-col gap-1">
      <input
        id={id}
        value={value}
        onChange={(e) => {
          onAvailability?.(false)
          onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
        }}
        required
        maxLength={30}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="jai-achala"
        className={inputClassName}
      />
      <p className="flex items-center gap-1 text-xs text-muted-foreground">
        {handle && isSettled ? (
          isAvailable ? (
            <Check className="h-3.5 w-3.5 text-green-600" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
          )
        ) : null}
        <span>
          {handle && isSettled && !isAvailable
            ? check.data?.reason
            : origin
              ? `${bandOrigin({ handle: handle || 'your-band', appUrl: origin }).replace(/^https?:\/\//, '')} — your band's public page`
              : null}
        </span>
      </p>
    </div>
  )
}
