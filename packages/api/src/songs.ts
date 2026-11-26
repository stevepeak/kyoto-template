import { and, asc, eq, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText, optionalUrl } from './fields'
import { protectedProcedure, router } from './trpc'

const songFields = z.object({
  title: z.string().trim().min(1).max(200),
  artist: optionalText(200),
  key: optionalText(10),
  capo: z.number().int().min(0).max(11),
  type: z.enum(schema.SONG_TYPES).nullable().default(null),
  youtubeUrl: optionalUrl.default(null),
  recordingUrl: optionalUrl.default(null),
  /** Listed on the public home page. */
  isPublic: z.boolean().default(false),
  /** Markdown, as is `pronunciation`. */
  meaning: optionalText(5_000),
  pronunciation: optionalText(5_000),
})

const songIdInput = z.object({ id: z.string() })

export const songsRouter = router({
  /** The signed-in user's songs, A–Z. */
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.song.id,
        title: schema.song.title,
        artist: schema.song.artist,
        key: schema.song.key,
        capo: schema.song.capo,
        type: schema.song.type,
        isPublic: schema.song.isPublic,
      })
      .from(schema.song)
      .where(eq(schema.song.userId, ctx.user.id))
      .orderBy(asc(schema.song.title))
  }),

  get: protectedProcedure.input(songIdInput).query(async ({ ctx, input }) => {
    const [song] = await ctx.db
      .select()
      .from(schema.song)
      .where(
        and(eq(schema.song.id, input.id), eq(schema.song.userId, ctx.user.id)),
      )
      .limit(1)
    if (!song) throw new TRPCError({ code: 'NOT_FOUND' })
    return song
  }),

  create: protectedProcedure
    .input(songFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      const now = new Date()
      await ctx.db.insert(schema.song).values({
        ...input,
        id,
        userId: ctx.user.id,
        createdAt: now,
        updatedAt: now,
      })
      return { id }
    }),

  update: protectedProcedure
    .input(songFields.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input
      const updated = await ctx.db
        .update(schema.song)
        .set({ ...fields, updatedAt: new Date() })
        .where(and(eq(schema.song.id, id), eq(schema.song.userId, ctx.user.id)))
        .returning({ id: schema.song.id })
      if (updated.length === 0) throw new TRPCError({ code: 'NOT_FOUND' })
      return { id }
    }),

  /** Also removes the song from every event it was chosen for. */
  delete: protectedProcedure
    .input(songIdInput)
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.song)
        .where(
          and(
            eq(schema.song.id, input.id),
            eq(schema.song.userId, ctx.user.id),
          ),
        )
      return { ok: true }
    }),
})
