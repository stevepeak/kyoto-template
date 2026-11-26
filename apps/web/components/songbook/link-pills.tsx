'use client'

import { Link2 } from 'lucide-react'
import {
  type ComponentType,
  type KeyboardEventHandler,
  type ReactElement,
  type SVGProps,
  useEffect,
  useRef,
  useState,
} from 'react'

import { Tooltip } from '@/components/tooltip'

export type LinkSpec<F extends string> = {
  readonly field: F
  /** Holds an optional title shown on the pill; none shows only the logo. */
  readonly titleField?: F
  readonly name: string
  readonly placeholder: string
  readonly Logo: ComponentType<SVGProps<SVGSVGElement>>
  readonly color: string
  /** Plays the link in place instead of opening it, when it returns a URL. */
  readonly embedUrl?: (args: { url: string }) => string | null
}

type LinkPillsProps<F extends string> = {
  readonly specs: readonly LinkSpec<F>[]
  readonly values: Readonly<Record<F, string | null>>
  /** `label` names the edit in the page's change list. */
  readonly onChange: (
    patch: Partial<Record<F, string | null>>,
    label: string,
  ) => void
  /** The embeddable link playing now, if any. */
  readonly playing?: F | null
  readonly onPlayingChange?: (playing: F | null) => void
}

const pill =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs'

// One label for both platforms — sniffing the OS would mismatch on hydration.
const EDIT_HINT = '⌘/Ctrl-click to edit'

/**
 * Links as pills — click plays an embeddable one or opens the rest in a new
 * tab, ⌘/Ctrl-click edits it; a ghost link icon opens a menu of the link types
 * not added yet.
 */
export function LinkPills<F extends string>({
  specs,
  values,
  onChange,
  playing = null,
  onPlayingChange,
}: LinkPillsProps<F>): ReactElement {
  // The link type being edited — set or not yet added.
  const [editing, setEditing] = useState<F | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const links = specs.map((spec) => ({
    spec,
    url: values[spec.field],
    title: spec.titleField ? values[spec.titleField] : null,
  }))
  const shown = links.filter(
    ({ spec, url }) => url !== null || editing === spec.field,
  )
  const options = links
    .filter(({ spec, url }) => url === null && editing !== spec.field)
    .map(({ spec }) => spec)

  return (
    <>
      {shown.map(({ spec, url, title }) => (
        <LinkPill
          key={spec.field}
          spec={spec}
          url={url}
          title={title}
          editing={editing === spec.field}
          isPlaying={playing === spec.field}
          onPlay={() => {
            onPlayingChange?.(playing === spec.field ? null : spec.field)
          }}
          onEdit={() => setEditing(spec.field)}
          onDone={(next) => {
            if (next !== undefined) {
              const patch: Partial<Record<F, string | null>> = {}
              patch[spec.field] = next?.url ?? null
              if (spec.titleField) {
                patch[spec.titleField] = next?.title ?? null
              }
              onChange(
                patch,
                next === null
                  ? `Removed the ${spec.name} link`
                  : `Set the ${spec.name} link`,
              )
            }
            if (next === null && playing === spec.field) {
              onPlayingChange?.(null)
            }
            setEditing(null)
          }}
        />
      ))}
      {options.length > 0 && (
        <AddLinkMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          options={options}
          onPick={(field) => {
            setMenuOpen(false)
            setEditing(field)
          }}
        />
      )}
    </>
  )
}

function AddLinkMenu<F extends string>({
  open,
  onOpenChange,
  options,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  options: readonly LinkSpec<F>[]
  onPick: (field: F) => void
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !(e.target instanceof Node && ref.current?.contains(e.target))
      ) {
        onOpenChange(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open, onOpenChange])

  return (
    <span ref={ref} className="relative inline-flex">
      <button
        type="button"
        aria-label="Add a link"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Add a link"
        onClick={() => onOpenChange(!open)}
        className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full left-0 z-10 mt-1 flex min-w-36 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {options.map(({ field, name, Logo, color }) => (
            <button
              key={field}
              type="button"
              role="menuitem"
              onClick={() => onPick(field)}
              className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
            >
              <Logo
                className={`h-3.5 w-3.5 shrink-0 ${color}`}
                aria-hidden="true"
              />
              {name}
            </button>
          ))}
        </div>
      )}
    </span>
  )
}

function LinkPill<F extends string>({
  spec: { name, placeholder, Logo, color, embedUrl, titleField },
  url,
  title,
  editing,
  isPlaying,
  onPlay,
  onEdit,
  onDone,
}: {
  spec: LinkSpec<F>
  url: string | null
  title: string | null
  editing: boolean
  isPlaying: boolean
  onPlay: () => void
  onEdit: () => void
  /** `undefined` cancels; `null` removes the link. */
  onDone: (next?: { url: string; title: string | null } | null) => void
}) {
  const [draft, setDraft] = useState(url ?? '')
  const [titleDraft, setTitleDraft] = useState(title ?? '')
  const logo = (
    <Logo className={`h-3.5 w-3.5 shrink-0 ${color}`} aria-hidden="true" />
  )

  if (editing) {
    const commit = () => {
      const nextUrl = draft.trim()
      onDone(
        nextUrl ? { url: nextUrl, title: titleDraft.trim() || null } : null,
      )
    }
    const keys: KeyboardEventHandler<HTMLInputElement> = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        commit()
      } else if (e.key === 'Escape') {
        onDone()
      }
    }
    return (
      <span
        className={`${pill} bg-muted ring-1 ring-ring`}
        // Commit once focus leaves the pill, not when moving between inputs.
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) commit()
        }}
      >
        {logo}
        <input
          type="url"
          inputMode="url"
          aria-label={`${name} link`}
          placeholder={placeholder}
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={keys}
          className="w-56 bg-transparent outline-none placeholder:text-muted-foreground"
        />
        {titleField && (
          <>
            <span className="text-muted-foreground/50" aria-hidden="true">
              ·
            </span>
            <input
              aria-label={`${name} link title`}
              placeholder="Title (optional)"
              value={titleDraft}
              maxLength={80}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={keys}
              className="w-28 bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </>
        )}
      </span>
    )
  }

  const canEmbed = url !== null && embedUrl?.({ url }) != null
  const action = canEmbed ? (isPlaying ? 'Close' : 'Play') : 'Open'

  return (
    <Tooltip
      content={
        <>
          {title ? `${action} “${title}” on ${name}` : `${action} on ${name}`}
          <span className="opacity-60"> · {EDIT_HINT}</span>
        </>
      }
    >
      <button
        type="button"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey) {
            setDraft(url ?? '')
            setTitleDraft(title ?? '')
            onEdit()
          } else if (canEmbed) {
            onPlay()
          } else if (url) {
            window.open(url, '_blank', 'noopener,noreferrer')
          }
        }}
        aria-label={
          title ? `${action} “${title}” on ${name}` : `${action} on ${name}`
        }
        aria-pressed={canEmbed ? isPlaying : undefined}
        className={`${pill} text-foreground ${isPlaying ? 'bg-muted ring-1 ring-ring' : 'bg-muted hover:bg-muted/70'}`}
      >
        {logo}
        {title && <span className="max-w-40 truncate">{title}</span>}
      </button>
    </Tooltip>
  )
}
