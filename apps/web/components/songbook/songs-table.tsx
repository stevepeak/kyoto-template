'use client'

import { Music, Search, Tag } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

const filterClass =
  'rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/20'

/** The distinct, non-empty values of a column, A–Z, for a filter menu. */
function distinct(values: (string | null)[]): string[] {
  const unique = new Set(values.filter((value) => value !== null))
  return [...unique].sort((a, b) => a.localeCompare(b))
}

/** The user's songs, with search and filters; click a row to open one. */
export function SongsTable() {
  const router = useRouter()
  const songs = trpc.songs.list.useQuery()
  const [query, setQuery] = useState('')
  const [key, setKey] = useState('')
  const [artist, setArtist] = useState('')
  const [tag, setTag] = useState('')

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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title or artist"
            aria-label="Search songs"
            className={`${filterClass} w-full pl-9 placeholder:text-muted-foreground`}
          />
        </label>
        <select
          value={key}
          onChange={(e) => setKey(e.target.value)}
          aria-label="Filter by key"
          className={filterClass}
        >
          <option value="">All keys</option>
          {distinct(songs.data.map((song) => song.key)).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          value={artist}
          onChange={(e) => setArtist(e.target.value)}
          aria-label="Filter by artist"
          className={`${filterClass} sm:max-w-56`}
        >
          <option value="">All artists</option>
          {distinct(songs.data.map((song) => song.artist)).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          aria-label="Filter by tag"
          className={`${filterClass} sm:max-w-48`}
        >
          <option value="">All tags</option>
          {distinct(songs.data.flatMap((song) => song.tags)).map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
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
                  Song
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
              {matches.map((song) => (
                <tr
                  key={song.id}
                  onClick={() => router.push(`/songs/${song.id}`)}
                  className="cursor-pointer hover:bg-muted/50"
                >
                  <td className="px-4 py-3.5">
                    <Link
                      href={`/songs/${song.id}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {song.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground">
                    {song.artist ?? '—'}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-muted-foreground">
                    {song.key ?? '—'}
                  </td>
                  <td className="px-4 py-3.5">
                    {song.tags.length === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {song.tags.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={(e) => {
                              // Filter by the tag rather than opening the song.
                              e.stopPropagation()
                              setTag(name)
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground"
                          >
                            <Tag className="h-3 w-3" aria-hidden="true" />
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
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
