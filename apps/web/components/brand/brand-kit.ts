import type { AppRouter } from '@app/api'
import type { inferRouterOutputs } from '@trpc/server'

type BrandKit = inferRouterOutputs<AppRouter>['brand']['get']
export type BrandAsset = BrandKit['assets'][number]
export type BrandColor = BrandKit['colors'][number]
/** A font in the kit — a Google Font. */
export type BrandFont = BrandAsset & { kind: 'font' }
