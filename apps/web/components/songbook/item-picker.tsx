'use client'

import { Command } from 'cmdk'
import { Plus, Search } from 'lucide-react'
import { type ReactElement, useEffect, useRef, useState } from 'react'

type PickerItem = {
  readonly id: string
  readonly title: string
  /** Shown after the title, dimmed, and searched too — e.g. a song's artist. */
  readonly subtitle: string | null
}

type ItemPickerProps = {
  /** Items that can still be added. */
  readonly items: readonly PickerItem[]
  /** What's picked, e.g. `song` / `songs`. */
  readonly noun: { readonly one: string; readonly many: string }
  readonly onPick: (args: { id: string }) => void
  readonly className?: string
}

/**
 * A search box that opens a filtered list (title or subtitle). Pick one with a
 * click or Enter; the box clears and stays focused to add the next.
 */
export function ItemPicker({
  items,
  noun,
  onPick,
  className = '',
}: ItemPickerProps): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const isEmpty = items.length === 0

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent) => {
      if (!(e.target instanceof Node && ref.current?.contains(e.target))) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [isOpen])

  return (
    <div ref={ref} className={`relative ${className}`}>
      <Command
        loop
        onKeyDown={(e) => {
          if (e.key === 'Escape') setIsOpen(false)
        }}
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Command.Input
            value={query}
            onValueChange={(next) => {
              setQuery(next)
              setIsOpen(true)
            }}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            disabled={isEmpty}
            placeholder={
              isEmpty ? `Every ${noun.one} is chosen` : `Add a ${noun.one}…`
            }
            aria-label={`Add a ${noun.one}`}
            className="w-full rounded-full border border-input bg-background py-1.5 pr-3 pl-9 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground focus:border-primary/40 focus:bg-primary/5 disabled:opacity-50"
          />
        </div>

        {isOpen && !isEmpty ? (
          <Command.List className="absolute top-full right-0 left-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-md">
            <Command.Empty className="px-3 py-4 text-center text-sm text-muted-foreground">
              No {noun.many} match “{query}”
            </Command.Empty>
            {items.map((item) => (
              <Command.Item
                key={item.id}
                value={item.id}
                keywords={[item.title, item.subtitle ?? '']}
                onSelect={() => {
                  onPick({ id: item.id })
                  setQuery('')
                }}
                className="group flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm data-[selected=true]:bg-muted"
              >
                <span className="min-w-0 flex-1 truncate">
                  <span className="text-foreground">{item.title}</span>
                  {item.subtitle ? (
                    <span className="ml-2 text-muted-foreground">
                      {item.subtitle}
                    </span>
                  ) : null}
                </span>
                <Plus
                  className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 group-data-[selected=true]:opacity-100"
                  aria-hidden="true"
                />
              </Command.Item>
            ))}
          </Command.List>
        ) : null}
      </Command>
    </div>
  )
}
