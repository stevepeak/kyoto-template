import { and, asc, type DB, desc, eq, inArray, schema, sql } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText, optionalUrl } from './fields'
import { protectedProcedure, router } from './trpc'

/**
 * Songs per event. Keeps `setSongs` inside D1's 100 bound parameters per
 * statement (3 per inserted row) without chunking.
 */
const MAX_EVENT_SONGS = 30

const eventFields = z.object({
  name: z.string().trim().min(1).max(200),
  /** `YYYY-MM-DD`, or `null` when not scheduled yet. */
  date: z.iso.date().nullable(),
  time: optionalText(50).default(null),
  location: optionalText(200).default(null),
  link: optionalUrl.default(null),
})

const eventIdInput = z.object({ id: z.string() })

async function assertOwnsEvent(
  db: DB,
  args: { eventId: string; userId: string },
): Promise<void> {
  const [row] = await db
    .select({ id: schema.event.id })
    .from(schema.event)
    .where(
      and(
        eq(schema.event.id, args.eventId),
        eq(schema.event.userId, args.userId),
      ),
    )
    .limit(1)
  if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
}

export const eventsRouter = router({
  /** The signed-in user's events, newest date first (undated ones last). */
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.event.id,
        name: schema.event.name,
        date: schema.event.date,
        time: schema.event.time,
        location: schema.event.location,
        link: schema.event.link,
        songCount: sql<number>`(select count(*) from event_song es where es.event_id = event.id)`,
      })
      .from(schema.event)
      .where(eq(schema.event.userId, ctx.user.id))
      .orderBy(desc(schema.event.date), desc(schema.event.createdAt))
  }),

  /** An event with its songs in playing order — also what the sheet prints. */
  get: protectedProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    const [event] = await ctx.db
      .select({
        id: schema.event.id,
        name: schema.event.name,
        date: schema.event.date,
        time: schema.event.time,
        location: schema.event.location,
        link: schema.event.link,
      })
      .from(schema.event)
      .where(
        and(
          eq(schema.event.id, input.id),
          eq(schema.event.userId, ctx.user.id),
        ),
      )
      .limit(1)
    if (!event) throw new TRPCError({ code: 'NOT_FOUND' })

    const songs = await ctx.db
      .select({
        id: schema.song.id,
        title: schema.song.title,
        artist: schema.song.artist,
        key: schema.song.key,
        capo: schema.song.capo,
        meaning: schema.song.meaning,
        pronunciation: schema.song.pronunciation,
      })
      .from(schema.eventSong)
      .innerJoin(schema.song, eq(schema.eventSong.songId, schema.song.id))
      .where(eq(schema.eventSong.eventId, event.id))
      .orderBy(asc(schema.eventSong.position))
    return { ...event, songs }
  }),

  create: protectedProcedure
    .input(eventFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.event).values({
        ...input,
        id,
        userId: ctx.user.id,
        createdAt: new Date(),
      })
      return { id }
    }),

  delete: protectedProcedure
    .input(eventIdInput)
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.event)
        .where(
          and(
            eq(schema.event.id, input.id),
            eq(schema.event.userId, ctx.user.id),
          ),
        )
      return { ok: true }
    }),

  /** Replaces the event's song list; the array order is the playing order. */
  setSongs: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        songIds: z.array(z.string()).max(MAX_EVENT_SONGS),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertOwnsEvent(ctx.db, {
        eventId: input.id,
        userId: ctx.user.id,
      })
      const songIds = [...new Set(input.songIds)]
      if (songIds.length > 0) {
        const owned = await ctx.db
          .select({ id: schema.song.id })
          .from(schema.song)
          .where(
            and(
              eq(schema.song.userId, ctx.user.id),
              inArray(schema.song.id, songIds),
            ),
          )
        if (owned.length !== songIds.length) {
          throw new TRPCError({ code: 'NOT_FOUND' })
        }
      }

      const clear = ctx.db
        .delete(schema.eventSong)
        .where(eq(schema.eventSong.eventId, input.id))
      if (songIds.length === 0) {
        await clear
      } else {
        await ctx.db.batch([
          clear,
          ctx.db.insert(schema.eventSong).values(
            songIds.map((songId, position) => ({
              eventId: input.id,
              songId,
              position,
            })),
          ),
        ])
      }
      return { ok: true }
    }),
})
