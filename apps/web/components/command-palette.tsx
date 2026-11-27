'use client'

import { Command } from 'cmdk'
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
  LogOut,
  MicVocal,
  Monitor,
  Moon,
  Music,
  Search,
  Sun,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

import { ADMIN_NAV_ITEMS, NAV_ITEMS } from '@/components/app-shell/nav'
import { SETTINGS_GROUPS } from '@/components/settings/settings-nav'
import { useSongNeighbors } from '@/components/songbook/use-song-neighbors'
import { authClient } from '@/lib/auth-client'
import { formatEventDate } from '@/lib/songbook/format-date'
import { trpc } from '@/lib/trpc'

export const THEME_OPTIONS: {
  value: string
  label: string
  icon: LucideIcon
}[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

const noopSubscribe = () => () => {}

interface ShortcutHintProps {
  /** The key pressed with ⌘ / Ctrl. */
  keyName: string
  className?: string
}

/** `⌘<key>` on Apple platforms, `Ctrl <key>` elsewhere (`⌘` during SSR). */
export function ShortcutHint({ keyName, className }: ShortcutHintProps) {
  const isMac = useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => true,
  )
  return (
    <kbd
      className={`rounded border border-gray-200 px-1.5 font-sans text-[0.6875rem] text-gray-400 ${className ?? ''}`}
    >
      {isMac ? `⌘${keyName}` : `Ctrl ${keyName}`}
    </kbd>
  )
}

const groupClass =
  'px-1 py-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[0.6875rem] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-gray-500 [&_[cmdk-group-heading]]:uppercase'

const itemClass =
  'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 data-[selected=true]:bg-gray-100 data-[selected=true]:text-gray-900'

interface SongStepItemProps {
  label: string
  icon: LucideIcon
  /** The arrow pressed with ⌘ / Ctrl on the song page. */
  keyName: string
  /** The song it goes to. */
  title: string
  onSelect: () => void
}

/** "Next song" / "Previous song": names where it goes and its shortcut. */
function SongStepItem({
  label,
  icon: Icon,
  keyName,
  title,
  onSelect,
}: SongStepItemProps) {
  return (
    <Command.Item
      value={label.toLowerCase()}
      keywords={['go', 'navigate', title]}
      onSelect={onSelect}
      className={itemClass}
    >
      <Icon className="h-4 w-4 text-gray-500" aria-hidden="true" />
      <span className="shrink-0">{label}</span>
      <span className="min-w-0 truncate text-xs text-gray-400">{title}</span>
      <ShortcutHint keyName={keyName} className="ml-auto shrink-0" />
    </Command.Item>
  )
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Include the admin pages (007 console, setup). */
  isAdmin: boolean
}

/** The palette's current sub-list; `root` is the main search. */
type PalettePage = 'root' | 'add-to-event'

/**
 * The ⌘K / Ctrl+K palette: find a song, event or artist, jump to a page,
 * switch theme, sign out. On a song page it can also add that song to an
 * event. Records load when the palette first opens and cmdk filters them
 * client-side.
 */
export function CommandPalette({
  open,
  onOpenChange,
  isAdmin,
}: CommandPaletteProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [page, setPage] = useState<PalettePage>('root')
  const [search, setSearch] = useState('')
  const utils = trpc.useUtils()
  const songs = trpc.songs.list.useQuery(undefined, { enabled: open })
  const events = trpc.events.list.useQuery(undefined, { enabled: open })
  const artists = trpc.artists.list.useQuery(undefined, { enabled: open })

  // The song being viewed, if any — the target of song actions.
  const currentSongId = /^\/songs\/([^/]+)$/.exec(pathname)?.[1]
  const currentSong = songs.data?.find((song) => song.id === currentSongId)
  const neighbors = useSongNeighbors({
    songId: currentSongId ?? null,
    isEnabled: open,
  })

  const addToEvent = trpc.events.addSongs.useMutation({
    onSuccess: (result, input) => {
      void utils.events.invalidate()
      const name =
        events.data?.find((e) => e.id === input.id)?.name ?? 'the event'
      toast.success(
        result.added === 0 ? `Already on ${name}` : `Added to ${name}`,
        {
          action: {
            label: 'Open',
            onClick: () => router.push(`/events/${input.id}`),
          },
        },
      )
    },
    onError: (error) => toast.error(error.message),
  })

  const setOpen = (next: boolean) => {
    if (!next) {
      setPage('root')
      setSearch('')
    }
    onOpenChange(next)
  }

  const goTo = (next: PalettePage) => {
    setPage(next)
    setSearch('')
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        if (open) {
          setPage('root')
          setSearch('')
        }
        onOpenChange(!open)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onOpenChange])

  const run = (action: () => void) => {
    setOpen(false)
    action()
  }

  const signOut = async () => {
    await authClient.signOut()
    router.push('/login')
    router.refresh()
  }

  const pages = isAdmin ? [...NAV_ITEMS, ...ADMIN_NAV_ITEMS] : NAV_ITEMS

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Command palette"
      overlayClassName="fixed inset-0 z-50 frosted-backdrop"
      contentClassName="fixed top-[15vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl"
    >
      <div className="flex items-center gap-2 border-b border-gray-200 px-3">
        {page === 'root' ? (
          <Search
            className="h-4 w-4 shrink-0 text-gray-400"
            aria-hidden="true"
          />
        ) : (
          <button
            type="button"
            onClick={() => goTo('root')}
            aria-label="Back"
            className="shrink-0 text-gray-400 hover:text-gray-700"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <Command.Input
          value={search}
          onValueChange={setSearch}
          onKeyDown={(e) => {
            // Backspace on an empty sub-list returns to the main search.
            if (e.key === 'Backspace' && search === '' && page !== 'root') {
              e.preventDefault()
              goTo('root')
            }
          }}
          placeholder={
            page === 'add-to-event' && currentSong
              ? `Add “${currentSong.title}” to event…`
              : 'Type a command or search…'
          }
          className="h-11 w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />
      </div>

      <Command.List className="max-h-80 overflow-y-auto py-1">
        <Command.Empty className="px-3 py-6 text-center text-sm text-gray-500">
          {page === 'add-to-event' && events.isLoading
            ? 'Loading…'
            : 'No results.'}
        </Command.Empty>

        {page === 'add-to-event' && currentSong && (
          <Command.Group heading="Add to event" className={groupClass}>
            {(events.data ?? []).map((event) => (
              <Command.Item
                key={event.id}
                value={`event ${event.id} ${event.name}`}
                keywords={[event.location ?? '', event.date ?? '']}
                onSelect={() => {
                  return run(() => {
                    return addToEvent.mutate({
                      id: event.id,
                      songIds: [currentSong.id],
                    })
                  })
                }}
                className={itemClass}
              >
                <CalendarDays
                  className="h-4 w-4 text-gray-500"
                  aria-hidden="true"
                />
                <span className="truncate">{event.name}</span>
                <span className="ml-auto shrink-0 text-xs text-gray-400">
                  {event.date ? formatEventDate(event.date) : 'No date'}
                </span>
              </Command.Item>
            ))}
          </Command.Group>
        )}

        {page === 'root' && currentSong && (
          <Command.Group heading="This song" className={groupClass}>
            <Command.Item
              value="add song to event"
              keywords={['setlist', 'gathering', currentSong.title]}
              onSelect={() => goTo('add-to-event')}
              className={itemClass}
            >
              <CalendarPlus
                className="h-4 w-4 text-gray-500"
                aria-hidden="true"
              />
              <span className="truncate">Add song to event…</span>
              <span className="ml-auto truncate text-xs text-gray-400">
                {currentSong.title}
              </span>
            </Command.Item>
            {neighbors.next && (
              <SongStepItem
                label="Next song"
                icon={ChevronRight}
                keyName="→"
                title={neighbors.next.title}
                onSelect={() => {
                  const id = neighbors.next?.id
                  run(() => router.push(`/songs/${id}`))
                }}
              />
            )}
            {neighbors.prev && (
              <SongStepItem
                label="Previous song"
                icon={ChevronLeft}
                keyName="←"
                title={neighbors.prev.title}
                onSelect={() => {
                  const id = neighbors.prev?.id
                  run(() => router.push(`/songs/${id}`))
                }}
              />
            )}
          </Command.Group>
        )}

        {page === 'root' && (
          <>
            <Command.Group heading="Pages" className={groupClass}>
              {pages.map(({ href, label, icon: Icon }) => (
                <Command.Item
                  key={href}
                  value={`page ${label}`}
                  onSelect={() => run(() => router.push(href))}
                  className={itemClass}
                >
                  <Icon className="h-4 w-4 text-gray-500" aria-hidden="true" />
                  {label}
                </Command.Item>
              ))}
            </Command.Group>

            {songs.data && songs.data.length > 0 && (
              <Command.Group heading="Songs" className={groupClass}>
                {songs.data.map((song) => (
                  <Command.Item
                    key={song.id}
                    value={`song ${song.id} ${song.title}`}
                    keywords={[song.artist ?? '', ...song.tags]}
                    onSelect={() => run(() => router.push(`/songs/${song.id}`))}
                    className={itemClass}
                  >
                    <Music
                      className="h-4 w-4 text-gray-500"
                      aria-hidden="true"
                    />
                    <span className="truncate">{song.title}</span>
                    {song.artist && (
                      <span className="ml-auto truncate text-xs text-gray-400">
                        {song.artist}
                      </span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {events.data && events.data.length > 0 && (
              <Command.Group heading="Events" className={groupClass}>
                {events.data.map((event) => (
                  <Command.Item
                    key={event.id}
                    value={`event ${event.id} ${event.name}`}
                    keywords={[event.location ?? '', event.date ?? '']}
                    onSelect={() => {
                      return run(() => router.push(`/events/${event.id}`))
                    }}
                    className={itemClass}
                  >
                    <CalendarDays
                      className="h-4 w-4 text-gray-500"
                      aria-hidden="true"
                    />
                    <span className="truncate">{event.name}</span>
                    {event.date && (
                      <span className="ml-auto shrink-0 text-xs text-gray-400">
                        {event.date}
                      </span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {artists.data && artists.data.length > 0 && (
              <Command.Group heading="Artists" className={groupClass}>
                {artists.data.map((artist) => (
                  <Command.Item
                    key={artist.id}
                    value={`artist ${artist.id} ${artist.name}`}
                    keywords={[artist.email ?? '']}
                    onSelect={() => {
                      return run(() => router.push(`/artists/${artist.id}`))
                    }}
                    className={itemClass}
                  >
                    <MicVocal
                      className="h-4 w-4 text-gray-500"
                      aria-hidden="true"
                    />
                    <span className="truncate">{artist.name}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {SETTINGS_GROUPS.map((group) => (
              <Command.Group
                key={group.label}
                heading={`Settings · ${group.label}`}
                className={groupClass}
              >
                {group.tabs.map(({ href, label, icon: Icon }) => (
                  <Command.Item
                    key={href}
                    value={`settings ${label}`}
                    onSelect={() => run(() => router.push(href))}
                    className={itemClass}
                  >
                    <Icon
                      className="h-4 w-4 text-gray-500"
                      aria-hidden="true"
                    />
                    {label}
                  </Command.Item>
                ))}
              </Command.Group>
            ))}

            <Command.Group heading="Theme" className={groupClass}>
              {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                <Command.Item
                  key={value}
                  value={`theme ${label}`}
                  keywords={[
                    'appearance',
                    'mode',
                    value === 'dark' ? 'night' : '',
                  ]}
                  onSelect={() => run(() => setTheme(value))}
                  className={itemClass}
                >
                  <Icon className="h-4 w-4 text-gray-500" aria-hidden="true" />
                  {label} theme
                  {theme === value && (
                    <span className="ml-auto text-xs text-gray-400">
                      Current
                    </span>
                  )}
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Account" className={groupClass}>
              <Command.Item
                value="sign out log out"
                onSelect={() => run(signOut)}
                className={itemClass}
              >
                <LogOut className="h-4 w-4 text-gray-500" aria-hidden="true" />
                Sign out
              </Command.Item>
            </Command.Group>
          </>
        )}
      </Command.List>
    </Command.Dialog>
  )
}
