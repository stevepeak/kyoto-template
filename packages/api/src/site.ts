import { and, asc, type DB, desc, eq, gte, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText, optionalUrl } from './fields'
import { findBandByHandle } from './band'
import { bandHandleSchema } from './band-handle'
import { bandProcedure, publicProcedure, router } from './trpc'

const regularEventFields = z.object({
  name: z.string().trim().min(1).max(200),
  schedule: z.string().trim().min(1).max(100),
  location: optionalText(200),
})

/** The band whose public site this is, or NOT_FOUND. */
async function bandForSite(args: { db: DB; handle: string }) {
  const band = await findBandByHandle(args)
  if (!band) throw new TRPCError({ code: 'NOT_FOUND' })
  return band
}

const handleInput = z.object({ handle: z.string() })

/**
 * A band's public site (`<handle>.<ROOT_DOMAIN>`) and what visitors send
 * from it, plus the band's own view of those.
 */
export const siteRouter = router({
  /** Everything the band's public home page shows. */
  home: publicProcedure.input(handleInput).query(async ({ ctx, input }) => {
    const band = await bandForSite({ db: ctx.db, handle: input.handle })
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
        .where(eq(schema.regularEvent.bandId, band.id))
        .orderBy(asc(schema.regularEvent.createdAt)),
      ctx.db
        .select({
          id: schema.event.id,
          name: schema.event.name,
          icon: schema.event.icon,
          date: schema.event.date,
          time: schema.event.time,
          location: schema.event.location,
        })
        .from(schema.event)
        .where(
          and(
            eq(schema.event.bandId, band.id),
            eq(schema.event.isLive, true),
            gte(schema.event.date, today),
          ),
        )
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
        .where(
          and(eq(schema.song.bandId, band.id), eq(schema.song.isPublic, true)),
        )
        .orderBy(asc(schema.song.title)),
    ])
    return {
      band: { slug: band.slug, name: band.name },
      regularEvents,
      upcomingEvents,
      songs,
    }
  }),

  /**
   * Whether a band could take this handle — valid, unreserved and free. Public
   * (sign-up asks before there's a session); handles are public subdomains.
   */
  handleAvailable: publicProcedure
    .input(handleInput)
    .query(async ({ ctx, input }) => {
      const parsed = bandHandleSchema.safeParse(input.handle)
      if (!parsed.success) {
        return {
          handle: input.handle,
          isAvailable: false,
          reason: parsed.error.issues[0]?.message ?? 'Not a valid handle',
        }
      }
      const taken = await findBandByHandle({ db: ctx.db, handle: parsed.data })
      return {
        handle: parsed.data,
        isAvailable: !taken,
        reason: taken ? 'That handle is taken' : null,
      }
    }),

  // TODO: Turnstile + rate limit on the two public forms below.
  suggestSong: publicProcedure
    .input(
      z.object({
        handle: z.string(),
        name: z.string().trim().min(1).max(200),
        link: optionalUrl,
        notes: optionalText(2_000),
      }),
    )
    .mutation(async ({ ctx, input: { handle, ...input } }) => {
      const band = await bandForSite({ db: ctx.db, handle })
      await ctx.db.insert(schema.songSuggestion).values({
        ...input,
        id: crypto.randomUUID(),
        bandId: band.id,
        createdAt: new Date(),
      })
      return { ok: true }
    }),

  /** Joining twice is a no-op. TODO: confirmation email + unsubscribe. */
  subscribe: publicProcedure
    .input(
      z.object({
        handle: z.string(),
        name: optionalText(200),
        email: z.email().max(320).toLowerCase(),
      }),
    )
    .mutation(async ({ ctx, input: { handle, ...input } }) => {
      const band = await bandForSite({ db: ctx.db, handle })
      await ctx.db
        .insert(schema.subscriber)
        .values({
          ...input,
          id: crypto.randomUUID(),
          bandId: band.id,
          createdAt: new Date(),
        })
        .onConflictDoNothing()
      return { ok: true }
    }),

  suggestions: bandProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select()
      .from(schema.songSuggestion)
      .where(eq(schema.songSuggestion.bandId, ctx.band.id))
      .orderBy(desc(schema.songSuggestion.createdAt))
      .limit(200)
  }),

  subscribers: bandProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select()
      .from(schema.subscriber)
      .where(eq(schema.subscriber.bandId, ctx.band.id))
      .orderBy(desc(schema.subscriber.createdAt))
      .limit(200)
  }),

  myRegularEvents: bandProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.regularEvent.id,
        name: schema.regularEvent.name,
        schedule: schema.regularEvent.schedule,
        location: schema.regularEvent.location,
      })
      .from(schema.regularEvent)
      .where(eq(schema.regularEvent.bandId, ctx.band.id))
      .orderBy(asc(schema.regularEvent.createdAt))
  }),

  createRegularEvent: bandProcedure
    .input(regularEventFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.regularEvent).values({
        ...input,
        id,
        bandId: ctx.band.id,
        createdAt: new Date(),
      })
      return { id }
    }),

  deleteRegularEvent: bandProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.regularEvent)
        .where(
          and(
            eq(schema.regularEvent.id, input.id),
            eq(schema.regularEvent.bandId, ctx.band.id),
          ),
        )
      return { ok: true }
    }),
})
