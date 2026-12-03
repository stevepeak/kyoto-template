import { workflowInputs } from '@app/workflows-client'
import { z } from 'zod'

import { artistsRouter } from './artists'
import { brandRouter } from './brand'
import { listBands, pickBand } from './band'
import { chatRouter } from './chat'
import { chordsRouter } from './chords'
import { eventTodosRouter } from './event-todos'
import { eventsRouter } from './events'
import { fansRouter } from './fans'
import { notificationsRouter } from './notifications'
import { publicEventsRouter } from './public-events'
import { instrumentsRouter, samplesRouter } from './samples'
import { siteRouter } from './site'
import { songMediaRouter } from './song-media'
import { songsRouter } from './songs'
import { tagsRouter } from './tags'
import {
  createCallerFactory,
  protectedProcedure,
  publicProcedure,
  router,
} from './trpc'

export type { Context, SessionUser } from './context'
export {
  type Band,
  BAND_ROLES,
  type BandRole,
  findBandByHandle,
  isBandMember,
  resolveBand,
} from './band'
export { bandHandleSchema, RESERVED_HANDLES } from './band-handle'
export {
  type SampleLabel,
  sampleLabelColumns,
  sampleLabelSchema,
} from './samples'
export { artistFields, artistPatchFields } from './artists'
export { fanFields, fanPatchFields } from './fans'
export {
  eventFields,
  eventPatchFields,
  MAX_EVENT_ARTISTS,
  MAX_EVENT_SONGS,
} from './events'
export { songFields, songPatchFields } from './songs'
export {
  isNotificationEnabled,
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  notificationCategorySchema,
  setNotificationPreference,
} from './notifications'

const meRouter = router({
  /** The signed-in user, the band they work in (`null` before onboarding)
   * and every band they belong to. Also backs the MCP `whoami` tool. */
  whoami: protectedProcedure.query(async ({ ctx }) => {
    const bands = await listBands({ db: ctx.db, userId: ctx.user.id })
    const band = pickBand({ bands, preferredBandId: ctx.user.activeBandId })
    return { user: ctx.user, band, bands }
  }),
})

const helloRouter = router({
  world: publicProcedure
    .input(z.object({ name: z.string().optional() }))
    .query(({ input }) => {
      return {
        message: `Hello ${input.name ?? 'World'}!`,
      }
    }),
})

// Routes a tRPC mutation onto a workflow. Keeps the public surface stable so
// the client (`useWorkflowRun`) just sees `{ runId, accessToken }`.
const workflowsRouter = router({
  helloWorld: publicProcedure
    .input(workflowInputs['hello-world'])
    .mutation(async ({ ctx, input }) => {
      return await ctx.workflows.startRun('hello-world', input)
    }),
  exampleAgent: publicProcedure
    .input(workflowInputs['example-agent'])
    .mutation(async ({ ctx, input }) => {
      return await ctx.workflows.startRun('example-agent', input)
    }),
})

export const appRouter = router({
  me: meRouter,
  hello: helloRouter,
  workflows: workflowsRouter,
  notifications: notificationsRouter,
  chat: chatRouter,
  songs: songsRouter,
  songMedia: songMediaRouter,
  events: eventsRouter,
  eventTodos: eventTodosRouter,
  publicEvents: publicEventsRouter,
  artists: artistsRouter,
  fans: fansRouter,
  brand: brandRouter,
  samples: samplesRouter,
  instruments: instrumentsRouter,
  chords: chordsRouter,
  tags: tagsRouter,
  site: siteRouter,
})

// Export type router type signature,
// NOT the router itself.
export type AppRouter = typeof appRouter

/** Server-side caller (route handlers, the app MCP). */
export const createCaller = createCallerFactory(appRouter)
