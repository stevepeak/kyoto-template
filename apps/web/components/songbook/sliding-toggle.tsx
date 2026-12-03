import type { LucideIcon } from 'lucide-react'
import type { ReactElement } from 'react'

type SlidingToggleProps<Value extends string> = {
  /** Shown inside the pill before the options; names them for screen readers. */
  readonly label: string
  readonly options: readonly {
    value: Value
    label: string
    icon?: LucideIcon
  }[]
  readonly value: Value
  readonly onChange: (value: Value) => void
}

/** "[Label A | B | C]": one choice of a few, its highlight sliding across;
 * the label sits inside the pill. */
export function SlidingToggle<Value extends string>({
  label,
  options,
  value,
  onChange,
}: SlidingToggleProps<Value>): ReactElement {
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  return (
    <div className="flex items-center rounded-md bg-muted p-0.5 text-sm">
      <span className="pr-1.5 pl-2 text-muted-foreground">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        style={{
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
        className="relative grid"
      >
        <span
          aria-hidden="true"
          style={{
            transform: `translateX(${index * 100}%)`,
            width: `${100 / options.length}%`,
          }}
          className="absolute inset-y-0 left-0 rounded bg-background shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        />
        {options.map((option) => {
          const isPicked = option.value === value
          const Icon = option.icon
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isPicked}
              onClick={() => onChange(option.value)}
              className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-3 py-1 transition-colors ${
                isPicked
                  ? 'font-medium text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
