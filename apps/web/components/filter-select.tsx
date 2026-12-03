'use client'

import { Command } from 'cmdk'
import { Check, Layers, type LucideIcon, X } from 'lucide-react'
import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react'

const POPOVER_WIDTH = 240

type FilterSelectProps = {
  readonly value: string
  readonly onChange: (value: string) => void
  /** The filter's name, e.g. "Key". */
  readonly label: string
  /** Raw column values; nulls are dropped, duplicates counted, sorted A–Z. */
  readonly values: readonly (string | null)[]
  readonly icon?: LucideIcon
  /** Draws a value (in the list and the applied pill); plain text otherwise. */
  readonly renderOption?: (value: string) => ReactNode
  /** Offers "Group by …" at the top of the list when given. */
  readonly group?: {
    readonly isOn: boolean
    readonly onToggle: () => void
  }
}

/**
 * A filter pill: dashed outline when off, solid with the picked value and an ✕
 * once applied. Click to open a searchable list of the distinct values, each
 * with how many rows have it.
 */
export function FilterSelect({
  value,
  onChange,
  label,
  values,
  icon: Icon,
  renderOption,
  group,
}: FilterSelectProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  // Anchor the list to the pill's right edge when it would run off-screen.
  const [isAlignedRight, setIsAlignedRight] = useState(false)
  const isActive = value !== ''

  const counts = new Map<string, number>()
  for (const v of values) {
    if (v !== null) counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  const options = [...counts.keys()].sort((a, b) => {
    return a.localeCompare(b)
  })

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  return (
    <div ref={ref} className="relative">
      <div
        className={`inline-flex items-center rounded-full border px-1 text-sm transition-colors ${
          isActive || group?.isOn
            ? 'border-solid border-primary/40 bg-primary/5 text-foreground'
            : 'border-dashed border-input bg-card text-muted-foreground hover:text-foreground'
        }`}
      >
        <button
          type="button"
          aria-label={`Filter by ${label.toLowerCase()}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => {
            const left = ref.current?.getBoundingClientRect().left ?? 0
            setIsAlignedRight(
              left + POPOVER_WIDTH > document.documentElement.clientWidth,
            )
            setIsOpen(!isOpen)
          }}
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
        >
          {group?.isOn ? (
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          ) : Icon ? (
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          ) : null}
          <span
            className={
              group?.isOn
                ? 'font-medium text-primary'
                : isActive
                  ? 'font-medium'
                  : undefined
            }
          >
            {group?.isOn ? `Grouped by ${label.toLowerCase()}` : label}
          </span>
          {isActive ? (
            renderOption ? (
              renderOption(value)
            ) : (
              <span className="max-w-40 truncate rounded-md bg-muted px-1.5 text-xs text-foreground">
                {value}
              </span>
            )
          ) : null}
        </button>
        {isActive ? (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Clear ${label.toLowerCase()} filter`}
            className="mr-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <Command
          style={{ width: POPOVER_WIDTH }}
          className={`${isAlignedRight ? 'right-0' : 'left-0'} absolute top-full z-20 mt-1 rounded-md border border-border bg-popover text-popover-foreground shadow-md`}
        >
          <Command.Input
            autoFocus
            placeholder={`Search ${label.toLowerCase()}…`}
            className="h-9 w-full border-b border-border bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
          />
          <Command.List className="max-h-64 overflow-y-auto p-1">
            <Command.Empty className="px-3 py-4 text-center text-sm text-muted-foreground">
              No matches
            </Command.Empty>
            {group ? (
              <Command.Group>
                <Command.Item
                  forceMount
                  value={`group-by ${label}`}
                  onSelect={() => {
                    group.onToggle()
                    setIsOpen(false)
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
                >
                  <Layers
                    className={`h-4 w-4 shrink-0 ${group.isOn ? 'text-primary' : 'text-muted-foreground'}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    Group by {label.toLowerCase()}
                  </span>
                  {group.isOn ? (
                    <Check
                      className="ml-auto h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                  ) : null}
                </Command.Item>
                <Command.Separator
                  alwaysRender
                  className="-mx-1 my-1 h-px bg-border"
                />
              </Command.Group>
            ) : null}
            {options.map((option) => {
              const isSelected = option === value
              return (
                <Command.Item
                  key={option}
                  value={option}
                  onSelect={() => {
                    onChange(isSelected ? '' : option)
                    setIsOpen(false)
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : null}
                  </span>
                  {renderOption ? (
                    <span className="min-w-0 truncate">
                      {renderOption(option)}
                    </span>
                  ) : (
                    <span className="truncate">{option}</span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                    {counts.get(option)}
                  </span>
                </Command.Item>
              )
            })}
          </Command.List>
        </Command>
      ) : null}
    </div>
  )
}
