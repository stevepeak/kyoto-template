'use client'

import { KeyRound, Music, Search, Tag, User } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Fragment, useState } from 'react'

import { FilterSelect } from '@/components/filter-select'
import { SearchInput } from '@/components/search-input'
import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { TagPill, useTagLooks } from './tag-style'

type GroupBy = 'key' | 'artist' | 'tag'

type Song = {
  id: string
  key: string | null
  artist: string | null
  tags: string[]
}

/** Splits songs into A–Z groups by one field; songs without it go last
 * (under `null`). A song with several tags shows under each. */
function groupSongs<T extends Song>(args: {
  songs: T[]
  by: GroupBy
}): { name: string | null; songs: T[] }[] {
  const groups = new Map<string | null, T[]>()
  for (const song of args.songs) {
    const names =
      args.by === 'tag'
        ? song.tags.length > 0
          ? song.tags
          : [null]
        : [song[args.by]]
    for (const name of names)
      groups.set(name, [...(groups.get(name) ?? []), song])
  }
  return [...groups]
    .map(([name, songs]) => ({ name, songs }))
    .sort((a, b) => {
      return a.name === null
        ? 1
        : b.name === null
          ? -1
          : a.name.localeCompare(b.name)
    })
}

const NO_GROUP_LABEL = { key: 'No key', artist: 'No artist', tag: 'No tag' }

/** The user's songs, with search, filters and grouping; click a row to open
 * one. */
export function SongsTable() {
  const router = useRouter()
  const songs = trpc.songs.list.useQuery()
  const [query, setQuery] = useState('')
  const [key, setKey] = useState('')
  const [artist, setArtist] = useState('')
  const [tag, setTag] = useState('')
  const [groupBy, setGroupBy] = useState<GroupBy | null>(null)
  const tagLook = useTagLooks()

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

  const needle = query.trim().toLowerCase()
  const matches = songs.data.filter((song) => {
    return (
      (!key || song.key === key) &&
      (!artist || song.artist === artist) &&
      (!tag || song.tags.includes(tag)) &&
      (!needle ||
        `${song.title} ${song.artist ?? ''}`.toLowerCase().includes(needle))
    )
  })
  const isFiltered = Boolean(needle || key || artist || tag)

  const renderRow = (args: {
    song: (typeof matches)[number]
    group: string
  }) => (
    <tr
      key={`${args.group}:${args.song.id}`}
      onClick={() => router.push(`/songs/${args.song.id}`)}
      className="cursor-pointer hover:bg-muted/50"
    >
      <td className="px-4 py-3.5">
        <Link
          href={`/songs/${args.song.id}`}
          className="font-medium text-foreground hover:underline"
        >
          {args.song.title}
        </Link>
      </td>
      <td className="px-4 py-3.5 text-muted-foreground">
        {args.song.artist ?? '—'}
      </td>
      <td className="px-4 py-3.5 font-mono text-muted-foreground">
        {args.song.key ?? '—'}
      </td>
      <td className="px-4 py-3.5">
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
          className="flex-1"
        />
        <div className="flex flex-wrap gap-2">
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
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3 font-medium">
                  <span className="inline-flex items-baseline gap-1">
                    <span className="text-[10px] tabular-nums">
                      {matches.length}
                    </span>
                    {matches.length === 1 ? 'Song' : 'Songs'}
                  </span>
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Artist
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Key
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Tags
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {groupBy === null
                ? matches.map((song) => renderRow({ song, group: '' }))
                : groupSongs({ songs: matches, by: groupBy }).map((group) => (
                    <Fragment key={group.name ?? ''}>
                      <tr className="bg-muted/30">
                        <th
                          scope="colgroup"
                          colSpan={4}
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
    </div>
  )
}
