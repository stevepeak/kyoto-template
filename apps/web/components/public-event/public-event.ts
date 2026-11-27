import type { AppRouter } from '@app/api'
import type { inferRouterOutputs } from '@trpc/server'

/** What an event's public page shows (`publicEvents.get`). */
export type PublicEvent = inferRouterOutputs<AppRouter>['publicEvents']['get']

export type PublicArtist = PublicEvent['artists'][number]

/** A song on a live event's public song list (`publicEvents.song`). */
export type PublicSong = inferRouterOutputs<AppRouter>['publicEvents']['song']
