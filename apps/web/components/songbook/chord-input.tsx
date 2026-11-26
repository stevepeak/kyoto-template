'use client'

import { Plus } from 'lucide-react'
import {
  type CSSProperties,
  type KeyboardEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { toast } from 'sonner'

import {
  isCatalogChord,
  resolveChord,
  searchChords,
  spellChord,
} from '@/lib/songbook/chord-catalog'
import { trpc } from '@/lib/trpc'

type Option = { name: string; isNew: boolean }

interface ChordInputProps {
  /** The chord it starts with; '' for none. */
  initial: string
  /** A chord was picked: from the list, by Enter, or typed out in full. */
  onCommit: (name: string) => void
  /** Escape, or typing something that isn't a chord, then leaving. */
  onCancel?: () => void
  /** Clearing the box and leaving commits '' (e.g. to remove a chord). */
  allowEmpty?: boolean
  autoFocus?: boolean
  placeholder?: string
  'aria-label': string
  /** For the input itself. */
  className?: string
  inputStyle?: CSSProperties
}

/**
 * A chord picker: type to filter the standard and custom chords, arrows and
 * Enter (or a click) to pick. Something that isn't a chord yet can be added
 * as a custom one. Text is respelled as it's matched, so `a#m` picks `Bbm`.
 */
export function ChordInput({
  initial,
  onCommit,
  onCancel,
  allowEmpty = false,
  autoFocus,
  placeholder = 'Chord',
  'aria-label': ariaLabel,
  className = '',
  inputStyle,
}: ChordInputProps) {
  const listId = useId()
  const utils = trpc.useUtils()
  const custom = trpc.chords.list.useQuery().data ?? []
  const createChord = trpc.chords.create.useMutation({
    onSuccess: () => utils.chords.list.invalidate(),
    onError: (error) => toast.error(error.message),
  })
  const [text, setText] = useState(initial)
  const [isOpen, setIsOpen] = useState(Boolean(autoFocus))
  const [highlight, setHighlight] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  // The list is `position: fixed` under the input, so a scrolling parent
  // (the lyric lines scroll sideways) can't clip it.
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  )
  useLayoutEffect(() => {
    if (!isOpen) return
    const place = () => {
      const rect = inputRef.current?.getBoundingClientRect()
      if (rect) setAnchor({ top: rect.bottom + 4, left: rect.left })
    }
    place()
    window.addEventListener('scroll', place, { capture: true })
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, { capture: true })
      window.removeEventListener('resize', place)
    }
  }, [isOpen])

  const spelled = spellChord(text)
  const options: Option[] = searchChords({ query: text, custom }).map(
    (name) => ({ name, isNew: false }),
  )
  if (spelled && !resolveChord({ text, custom })) {
    options.push({ name: spelled, isNew: true })
  }
  const active = Math.min(highlight, options.length - 1)

  const commit = (name: string) => {
    setText(name)
    setIsOpen(false)
    onCommit(name)
  }
  const cancel = () => {
    setText(initial)
    setIsOpen(false)
    onCancel?.()
  }
  const choose = (option: Option) => {
    if (option.isNew && !isCatalogChord(option.name)) {
      createChord.mutate({ name: option.name })
    }
    commit(option.name)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setIsOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setHighlight((active + step + options.length) % options.length)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const option = options[active]
      if (!text.trim() && allowEmpty) commit('')
      else if (option) choose(option)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
    }
  }

  const onBlur = () => {
    const known = resolveChord({ text, custom })
    if (known) commit(known)
    else if (!text.trim() && allowEmpty) commit('')
    else cancel()
  }

  return (
    <span className="relative inline-block">
      <input
        ref={inputRef}
        autoFocus={autoFocus}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setHighlight(0)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        placeholder={placeholder}
        maxLength={20}
        autoComplete="off"
        spellCheck={false}
        className={className}
        style={inputStyle}
      />
      {isOpen && anchor && options.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          style={anchor}
          className="fixed z-50 max-h-64 min-w-44 overflow-y-auto rounded-md border border-border bg-popover p-1 text-sm text-popover-foreground shadow-md"
        >
          {options.map((option, i) => (
            <li
              key={`${option.isNew ? 'new:' : ''}${option.name}`}
              role="option"
              aria-selected={i === active}
              // Keep focus in the input, so its blur doesn't commit first.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
              onPointerEnter={() => setHighlight(i)}
              className={`flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 font-mono ${
                i === active ? 'bg-muted' : ''
              }`}
            >
              {option.isNew ? (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-sans text-muted-foreground">
                    Add custom chord
                  </span>
                  <span className="font-bold">{option.name}</span>
                </>
              ) : (
                <>
                  <span className="font-bold">{option.name}</span>
                  {isCatalogChord(option.name) ? null : (
                    <span className="ml-auto font-sans text-xs text-muted-foreground">
                      custom
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </span>
  )
}
