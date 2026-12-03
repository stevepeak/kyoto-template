'use client'

import { KeyRound, Music, Search, Tag, User } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useEffect, useRef, useState } from 'react'

import { FilterSelect } from '@/components/filter-select'
import { SearchInput } from '@/components/search-input'
import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { SongsBulkBar } from './songs-bulk-bar'
import {
  filterSongs,
  groupSongs,
  readSongsView,
  type SongsView,
  writeSongsView,
} from './songs-view-store'
import { TagPill, useTagLooks } from './tag-style'

type GroupBy = NonNullable<SongsView['groupBy']>

const NO_GROUP_LABEL = { key: 'No key', artist: 'No artist', tag: 'No tag' }

/** The user's songs, with search, filters and grouping; click a row to open
 * one. Tick rows (shift-click for a range) to add them to an event or retag
 * them together; while any are ticked, clicking a row ticks it too. Phones,
 * which only read songs, show title and key without the ticks. */
export function SongsTable() {
  const router = useRouter()
  const songs = trpc.songs.list.useQuery()
  // Search, filters and grouping come back as you left them in this tab.
  const [initialView] = useState(readSongsView)
  const [query, setQuery] = useState(initialView.query)
  const [key, setKey] = useState(initialView.key)
  const [artist, setArtist] = useState(initialView.artist)
  const [tag, setTag] = useState(initialView.tag)
  const [groupBy, setGroupBy] = useState<GroupBy | null>(initialView.groupBy)
  useEffect(() => {
    writeSongsView({ view: { query, key, artist, tag, groupBy } })
  }, [query, key, artist, tag, groupBy])
  const tagLook = useTagLooks()
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set())
  // The last row ticked, where a shift-click range starts.
  const anchorRef = useRef<string | null>(null)

  if (songs.isLoading) return <LoadingState variant="block" />
  if (!songs.data || songs.data.length === 0) {
    return (
      <EmptyState
        icon={Music}
        title="No songs yet"
        description="Add your first song — its key, capo, chords and lyrics."
      />
    )
  }

  const view = { query, key, artist, tag, groupBy }
  const matches = filterSongs({ songs: songs.data, view })
  const isFiltered = Boolean(query.trim() || key || artist || tag)
  const groups =
    groupBy === null ? null : groupSongs({ songs: matches, by: groupBy })
  // Rows in on-screen order; a song in several tag groups counts once.
  const visibleIds = [
    ...new Set(
      (groups ?? [{ songs: matches }]).flatMap((g) => g.songs.map((s) => s.id)),
    ),
  ]
  const selectedSongs = songs.data.filter((song) => selected.has(song.id))
  const visibleSelected = visibleIds.filter((id) => selected.has(id)).length

  // Checkboxes show on hover (or keyboard focus) until one is ticked.
  const checkboxReveal =
    selected.size > 0
      ? ''
      : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'

  const toggle = (args: { id: string; isRange: boolean }) => {
    const next = new Set(selected)
    const isOn = !selected.has(args.id)
    const from =
      anchorRef.current === null ? -1 : visibleIds.indexOf(anchorRef.current)
    const to = visibleIds.indexOf(args.id)
    const ids =
      args.isRange && from !== -1
        ? visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1)
        : [args.id]
    for (const id of ids) {
      if (isOn) next.add(id)
      else next.delete(id)
    }
    anchorRef.current = args.id
    setSelected(next)
  }
  const toggleAllVisible = () => {
    const next = new Set(selected)
    const isAll = visibleSelected === visibleIds.length
    for (const id of visibleIds) {
      if (isAll) next.delete(id)
      else next.add(id)
    }
    setSelected(next)
  }

  const renderRow = (args: {
    song: (typeof matches)[number]
    group: string
  }) => (
    <tr
      key={`${args.group}:${args.song.id}`}
      onClick={(e) => {
        if (selected.size > 0) {
          toggle({ id: args.song.id, isRange: e.shiftKey })
        } else {
          router.push(`/songs/${args.song.id}`)
        }
      }}
      className={`group cursor-pointer ${selected.has(args.song.id) ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/50'}`}
    >
      <td className="hidden w-10 py-3.5 pl-4 md:table-cell">
        <input
          type="checkbox"
          readOnly
          checked={selected.has(args.song.id)}
          aria-label={`Select ${args.song.title}`}
          onClick={(e) => {
            e.stopPropagation()
            toggle({ id: args.song.id, isRange: e.shiftKey })
          }}
          className={`h-4 w-4 cursor-pointer accent-primary ${checkboxReveal}`}
        />
      </td>
      <td className="px-4 py-3.5">
        <Link
          href={`/songs/${args.song.id}`}
          onClick={(e) => {
            // While selecting, the row's click ticks it instead.
            if (selected.size > 0) e.preventDefault()
          }}
          className="font-medium text-foreground hover:underline"
        >
          {args.song.title}
        </Link>
        {/* Phones drop the Artist column; it shows under the title. */}
        {args.song.artist ? (
          <span className="block text-muted-foreground md:hidden">
            {args.song.artist}
          </span>
        ) : null}
      </td>
      <td className="hidden px-4 py-3.5 text-muted-foreground md:table-cell">
        {args.song.artist ?? '—'}
      </td>
      <td className="px-4 py-3.5 font-mono text-muted-foreground">
        {args.song.key ?? '—'}
      </td>
      <td className="hidden px-4 py-3.5 md:table-cell">
        {args.song.tags.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            {args.song.tags.map((name) => (
              <button
                key={name}
                type="button"
                onClick={(e) => {
                  // Filter by the tag rather than opening the song.
                  e.stopPropagation()
                  setTag(name)
                }}
                className="rounded-full hover:opacity-80"
              >
                <TagPill name={name} look={tagLook(name)} />
              </button>
            ))}
          </div>
        )}
      </td>
    </tr>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by title or artist"
          label="Search songs"
          className="w-full sm:w-64"
        />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <FilterSelect
            icon={KeyRound}
            label="Key"
            group={{
              isOn: groupBy === 'key',
              onToggle: () => setGroupBy(groupBy === 'key' ? null : 'key'),
            }}
            value={key}
            onChange={setKey}
            values={songs.data.map((song) => song.key)}
          />
          <FilterSelect
            icon={User}
            label="Artist"
            group={{
              isOn: groupBy === 'artist',
              onToggle: () => {
                return setGroupBy(groupBy === 'artist' ? null : 'artist')
              },
            }}
            value={artist}
            onChange={setArtist}
            values={songs.data.map((song) => song.artist)}
          />
          <FilterSelect
            icon={Tag}
            label="Tag"
            group={{
              isOn: groupBy === 'tag',
              onToggle: () => setGroupBy(groupBy === 'tag' ? null : 'tag'),
            }}
            value={tag}
            onChange={setTag}
            values={songs.data.flatMap((song) => song.tags)}
            renderOption={(name) => (
              <TagPill name={name} look={tagLook(name)} />
            )}
          />
        </div>
      </div>

      {matches.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No songs match"
          description="Try a different search, key, artist or tag."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setKey('')
                setArtist('')
                setTag('')
              }}
              className="text-sm text-primary hover:text-primary-hover"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="group border-b border-border bg-muted/50 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="hidden w-10 py-3 pl-4 md:table-cell">
                  <input
                    type="checkbox"
                    readOnly
                    checked={
                      visibleIds.length > 0 &&
                      visibleSelected === visibleIds.length
                    }
                    ref={(el) => {
                      if (el) {
                        el.indeterminate =
                          visibleSelected > 0 &&
                          visibleSelected < visibleIds.length
                      }
                    }}
                    aria-label="Select all shown songs"
                    onClick={toggleAllVisible}
                    className={`h-4 w-4 cursor-pointer accent-primary ${checkboxReveal}`}
                  />
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="inline-flex items-baseline gap-1">
                    <span className="text-[10px] tabular-nums">
                      {matches.length}
                    </span>
                    {matches.length === 1 ? 'Song' : 'Songs'}
                  </span>
                </th>
                <th
                  scope="col"
                  className="hidden px-4 py-3 font-medium md:table-cell"
                >
                  Artist
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Key
                </th>
                <th
                  scope="col"
                  className="hidden px-4 py-3 font-medium md:table-cell"
                >
                  Tags
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {groups === null || groupBy === null
                ? matches.map((song) => renderRow({ song, group: '' }))
                : groups.map((group) => (
                    <Fragment key={group.name ?? ''}>
                      <tr className="bg-muted/30">
                        <th
                          scope="colgroup"
                          colSpan={5}
                          className="px-4 py-2 text-left text-xs font-medium text-muted-foreground"
                        >
                          <span className="inline-flex items-center gap-2">
                            {group.name === null ? (
                              NO_GROUP_LABEL[groupBy]
                            ) : groupBy === 'tag' ? (
                              <TagPill
                                name={group.name}
                                look={tagLook(group.name)}
                              />
                            ) : (
                              <span
                                className={`text-foreground ${groupBy === 'key' ? 'font-mono' : ''}`}
                              >
                                {group.name}
                              </span>
                            )}
                            <span className="tabular-nums">
                              {group.songs.length}
                            </span>
                          </span>
                        </th>
                      </tr>
                      {group.songs.map((song) => {
                        return renderRow({ song, group: group.name ?? '' })
                      })}
                    </Fragment>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {isFiltered && matches.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Showing {matches.length} of {songs.data.length} songs
        </p>
      ) : null}

      {selectedSongs.length > 0 ? (
        <SongsBulkBar
          songs={selectedSongs}
          onClear={() => setSelected(new Set())}
        />
      ) : null}
    </div>
  )
}
