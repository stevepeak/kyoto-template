'use client'

import { MicVocal } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { ArtistAvatar } from './artist-avatar'

/** The user's artists; click a row to see and edit their details. */
export function ArtistsTable() {
  const router = useRouter()
  const artists = trpc.artists.list.useQuery()

  if (artists.isLoading) return <LoadingState variant="block" />
  if (!artists.data || artists.data.length === 0) {
    return (
      <EmptyState
        icon={MicVocal}
        title="No artists yet"
        description="Add the musicians you play with above, then book them for your events."
      />
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <th scope="col" className="px-4 py-3 font-medium">
              Artist
            </th>
            <th
              scope="col"
              className="hidden px-4 py-3 font-medium sm:table-cell"
            >
              Email
            </th>
            <th
              scope="col"
              className="hidden px-4 py-3 font-medium md:table-cell"
            >
              Phone
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Events
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {artists.data.map((artist) => (
            <tr
              key={artist.id}
              onClick={() => router.push(`/artists/${artist.id}`)}
              className="cursor-pointer hover:bg-muted/50"
            >
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <ArtistAvatar
                    name={artist.name}
                    photoUrl={artist.photoUrl}
                    size="md"
                  />
                  <Link
                    href={`/artists/${artist.id}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {artist.name}
                  </Link>
                </div>
              </td>
              <td className="hidden px-4 py-2.5 text-muted-foreground sm:table-cell">
                {artist.email ?? '—'}
              </td>
              <td className="hidden px-4 py-2.5 whitespace-nowrap text-muted-foreground md:table-cell">
                {artist.phone ?? '—'}
              </td>
              <td className="px-4 py-2.5 text-right text-muted-foreground tabular-nums">
                {artist.eventCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
