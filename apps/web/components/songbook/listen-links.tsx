'use client'

import { Link2 } from 'lucide-react'
import {
  type ComponentType,
  type SVGProps,
  useEffect,
  useRef,
  useState,
} from 'react'

import { SpotifyLogo, YouTubeLogo } from '@/components/settings/brand-logos'
import { Tooltip } from '@/components/tooltip'
import { spotifyEmbedUrl, youtubeEmbedUrl } from '@/lib/songbook/embed'

type ListenLinksValues = {
  youtubeUrl: string | null
  spotifyUrl: string | null
}

export type LinkField = keyof ListenLinksValues

interface ListenLinksProps {
  values: ListenLinksValues
  /** `label` names the edit in the song's change list. */
  onChange: (patch: Partial<ListenLinksValues>, label: string) => void
  /** The link playing in the `ListenPlayer`, if any. */
  playing: LinkField | null
  onPlayingChange: (playing: LinkField | null) => void
}

type LinkSpec = {
  field: LinkField
  name: string
  placeholder: string
  Logo: ComponentType<SVGProps<SVGSVGElement>>
  color: string
  /** The in-app player URL, or `null` when the link can't be embedded. */
  embedUrl: (args: { url: string }) => string | null
  /** Player height — Spotify's compact track player is 152px. */
  height: string
}

const LINKS: LinkSpec[] = [
  {
    field: 'youtubeUrl',
    name: 'YouTube',
    placeholder: 'https://youtube.com/watch?v=…',
    Logo: YouTubeLogo,
    color: 'text-[#FF0000]',
    embedUrl: youtubeEmbedUrl,
    height: 'aspect-video',
  },
  {
    field: 'spotifyUrl',
    name: 'Spotify',
    placeholder: 'https://open.spotify.com/track/…',
    Logo: SpotifyLogo,
    color: 'text-[#1DB954]',
    embedUrl: spotifyEmbedUrl,
    height: 'h-[152px]',
  },
]

const pill =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs'

// One label for both platforms — sniffing the OS would mismatch on hydration.
const EDIT_HINT = '⌘/Ctrl-click to edit'

/**
 * Where to hear the song. Set links show as pills — click plays the song in
 * an embedded player, ⌘/Ctrl-click edits the link; a ghost link icon opens a
 * menu of the link types not added yet.
 */
export function ListenLinks({
  values,
  onChange,
  playing,
  onPlayingChange,
}: ListenLinksProps) {
  // The link type being edited — set or not yet added.
  const [editing, setEditing] = useState<LinkField | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const links = LINKS.map((spec) => ({ spec, url: values[spec.field] }))
  const shown = links.filter(
    ({ spec, url }) => url !== null || editing === spec.field,
  )
  const options = links
    .filter(({ spec, url }) => url === null && editing !== spec.field)
    .map(({ spec }) => spec)

  return (
    <>
      {shown.map(({ spec, url }) => (
        <LinkPill
          key={spec.field}
          spec={spec}
          url={url}
          editing={editing === spec.field}
          isPlaying={playing === spec.field}
          onPlay={() => {
            onPlayingChange(playing === spec.field ? null : spec.field)
          }}
          onEdit={() => setEditing(spec.field)}
          onDone={(next) => {
            if (next !== undefined) {
              onChange(
                { [spec.field]: next },
                next === null
                  ? `Removed the ${spec.name} link`
                  : `Set the ${spec.name} link`,
              )
            }
            if (next === null && playing === spec.field) onPlayingChange(null)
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

/** The embedded player for the link picked in `ListenLinks`. */
export function ListenPlayer({
  values,
  playing,
}: {
  values: ListenLinksValues
  playing: LinkField | null
}) {
  const spec = LINKS.find(({ field }) => field === playing)
  const url = spec ? values[spec.field] : null
  const src = spec && url ? spec.embedUrl({ url }) : null
  if (!spec || !src) return null

  return (
    <iframe
      key={src}
      src={src}
      title={`${spec.name} player`}
      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
      allowFullScreen
      loading="lazy"
      className={`w-full max-w-xl rounded-lg border-0 ${spec.height}`}
    />
  )
}

function AddLinkMenu({
  open,
  onOpenChange,
  options,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  options: LinkSpec[]
  onPick: (field: LinkField) => void
}) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !ref.current?.contains(e.target as Node)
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
          className="absolute left-0 top-full z-10 mt-1 flex min-w-36 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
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

function LinkPill({
  spec: { name, placeholder, Logo, color, embedUrl },
  url,
  editing,
  isPlaying,
  onPlay,
  onEdit,
  onDone,
}: {
  spec: LinkSpec
  url: string | null
  editing: boolean
  isPlaying: boolean
  onPlay: () => void
  onEdit: () => void
  /** `undefined` cancels; `null` removes the link. */
  onDone: (url?: string | null) => void
}) {
  const [draft, setDraft] = useState(url ?? '')
  const logo = (
    <Logo className={`h-3.5 w-3.5 shrink-0 ${color}`} aria-hidden="true" />
  )

  if (editing) {
    const commit = () => onDone(draft.trim() || null)
    return (
      <span className={`${pill} bg-muted ring-1 ring-ring`}>
        {logo}
        <input
          type="url"
          inputMode="url"
          aria-label={`${name} link`}
          placeholder={placeholder}
          value={draft}
          autoFocus
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              setDraft(url ?? '')
              onDone()
            }
          }}
          className="w-64 bg-transparent outline-none placeholder:text-muted-foreground"
        />
      </span>
    )
  }

  const canEmbed = url !== null && embedUrl({ url }) !== null
  const action = canEmbed ? (isPlaying ? 'Close' : 'Play') : 'Open'

  return (
    <Tooltip
      content={
        <>
          {action} on {name}
          <span className="opacity-60"> · {EDIT_HINT}</span>
        </>
      }
    >
      <button
        type="button"
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey) {
            setDraft(url ?? '')
            onEdit()
          } else if (canEmbed) {
            onPlay()
          } else if (url) {
            window.open(url, '_blank', 'noopener,noreferrer')
          }
        }}
        aria-label={`${action} on ${name}`}
        aria-pressed={canEmbed ? isPlaying : undefined}
        className={`${pill} text-foreground ${isPlaying ? 'bg-muted ring-1 ring-ring' : 'bg-muted hover:bg-muted/70'}`}
      >
        {logo}
      </button>
    </Tooltip>
  )
}
