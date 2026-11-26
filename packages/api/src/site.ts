import { and, asc, desc, eq, gte, schema } from '@app/db'
import { z } from 'zod'

import { optionalText, optionalUrl } from './fields'
import { protectedProcedure, publicProcedure, router } from './trpc'

const regularEventFields = z.object({
  name: z.string().trim().min(1).max(200),
  schedule: z.string().trim().min(1).max(100),
  location: optionalText(200),
})

/**
 * The public home page and what visitors send from it.
 * TODO: this assumes one host — the page lists every user's regular events,
 * dated events and public songs, and any signed-in user can read the
 * suggestions and the mailing list. Scope or gate these before opening
 * sign-up to others.
 */
export const siteRouter = router({
  /** Everything the public home page shows. */
  home: publicProcedure.query(async ({ ctx }) => {
    const today = new Date().toISOString().slice(0, 10)
    const [regularEvents, upcomingEvents, songs] = await Promise.all([
      ctx.db
        .select({
          id: schema.regularEvent.id,
          name: schema.regularEvent.name,
          schedule: schema.regularEvent.schedule,
          location: schema.regularEvent.location,
        })
        .from(schema.regularEvent)
        .orderBy(asc(schema.regularEvent.createdAt)),
      ctx.db
        .select({
          id: schema.event.id,
          name: schema.event.name,
          date: schema.event.date,
          time: schema.event.time,
          location: schema.event.location,
          link: schema.event.link,
        })
        .from(schema.event)
        .where(gte(schema.event.date, today))
        .orderBy(asc(schema.event.date)),
      ctx.db
        .select({
          id: schema.song.id,
          title: schema.song.title,
          artist: schema.song.artist,
          key: schema.song.key,
          type: schema.song.type,
          youtubeUrl: schema.song.youtubeUrl,
          recordingUrl: schema.song.recordingUrl,
        })
        .from(schema.song)
        .where(eq(schema.song.isPublic, true))
        .orderBy(asc(schema.song.title)),
    ])
    return { regularEvents, upcomingEvents, songs }
  }),

  // TODO: Turnstile + rate limit on the two public forms below.
  suggestSong: publicProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(200),
        link: optionalUrl,
        notes: optionalText(2_000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db.insert(schema.songSuggestion).values({
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date(),
      })
      return { ok: true }
    }),

  /** Joining twice is a no-op. TODO: confirmation email + unsubscribe. */
  subscribe: publicProcedure
    .input(
      z.object({
        name: optionalText(200),
        email: z.email().max(320).toLowerCase(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(schema.subscriber)
        .values({ ...input, id: crypto.randomUUID(), createdAt: new Date() })
        .onConflictDoNothing()
      return { ok: true }
    }),

  suggestions: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select()
      .from(schema.songSuggestion)
      .orderBy(desc(schema.songSuggestion.createdAt))
      .limit(200)
  }),

  subscribers: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select()
      .from(schema.subscriber)
      .orderBy(desc(schema.subscriber.createdAt))
      .limit(200)
  }),

  myRegularEvents: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.regularEvent.id,
        name: schema.regularEvent.name,
        schedule: schema.regularEvent.schedule,
        location: schema.regularEvent.location,
      })
      .from(schema.regularEvent)
      .where(eq(schema.regularEvent.userId, ctx.user.id))
      .orderBy(asc(schema.regularEvent.createdAt))
  }),

  createRegularEvent: protectedProcedure
    .input(regularEventFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.regularEvent).values({
        ...input,
        id,
        userId: ctx.user.id,
        createdAt: new Date(),
      })
      return { id }
    }),

  deleteRegularEvent: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.regularEvent)
        .where(
          and(
            eq(schema.regularEvent.id, input.id),
            eq(schema.regularEvent.userId, ctx.user.id),
          ),
        )
      return { ok: true }
    }),
})
