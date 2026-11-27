import { and, asc, desc, eq, schema, sql } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText, optionalUrl, patchShape } from './fields'
import { protectedProcedure, router } from './trpc'

export const artistFields = z.object({
  name: z.string().trim().min(1).max(200),
  /** Markdown. */
  bio: optionalText(20_000).default(null),
  email: optionalText(320)
    .refine((value) => value === null || z.email().safeParse(value).success, {
      message: 'Must be an email address',
    })
    .default(null),
  phone: optionalText(50).default(null),
  instagramUrl: optionalUrl.default(null),
  facebookUrl: optionalUrl.default(null),
  youtubeUrl: optionalUrl.default(null),
  spotifyUrl: optionalUrl.default(null),
  websiteUrl: optionalUrl.default(null),
})

/** Every artist field optional, for a patch. */
export const artistPatchFields = z.object(patchShape(artistFields.shape))

const artistIdInput = z.object({ id: z.string() })

export const artistsRouter = router({
  /** The signed-in user's artists, by name. */
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.artist.id,
        name: schema.artist.name,
        photoUrl: schema.artist.photoUrl,
        email: schema.artist.email,
        phone: schema.artist.phone,
        eventCount: sql<number>`(select count(*) from event_artist ea where ea.artist_id = artist.id)`,
      })
      .from(schema.artist)
      .where(eq(schema.artist.userId, ctx.user.id))
      .orderBy(asc(schema.artist.name))
  }),

  /** An artist with the events they've played, newest first. */
  get: protectedProcedure.input(artistIdInput).query(async ({ ctx, input }) => {
    const [artist] = await ctx.db
      .select({
        id: schema.artist.id,
        name: schema.artist.name,
        photoUrl: schema.artist.photoUrl,
        bio: schema.artist.bio,
        email: schema.artist.email,
        phone: schema.artist.phone,
        instagramUrl: schema.artist.instagramUrl,
        facebookUrl: schema.artist.facebookUrl,
        youtubeUrl: schema.artist.youtubeUrl,
        spotifyUrl: schema.artist.spotifyUrl,
        websiteUrl: schema.artist.websiteUrl,
      })
      .from(schema.artist)
      .where(
        and(
          eq(schema.artist.id, input.id),
          eq(schema.artist.userId, ctx.user.id),
        ),
      )
      .limit(1)
    if (!artist) throw new TRPCError({ code: 'NOT_FOUND' })

    const events = await ctx.db
      .select({
        id: schema.event.id,
        name: schema.event.name,
        icon: schema.event.icon,
        date: schema.event.date,
        location: schema.event.location,
      })
      .from(schema.eventArtist)
      .innerJoin(schema.event, eq(schema.eventArtist.eventId, schema.event.id))
      .where(eq(schema.eventArtist.artistId, artist.id))
      .orderBy(desc(schema.event.date), desc(schema.event.createdAt))
    return { ...artist, events }
  }),

  create: protectedProcedure
    .input(artistFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.artist).values({
        ...input,
        id,
        userId: ctx.user.id,
        createdAt: new Date(),
      })
      return { id }
    }),

  // TODO: delete the artist's photo from R2 too (`apps/web` owns the bucket;
  // `DELETE /api/artists/<id>/photo` does it for a single photo).
  delete: protectedProcedure
    .input(artistIdInput)
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.artist)
        .where(
          and(
            eq(schema.artist.id, input.id),
            eq(schema.artist.userId, ctx.user.id),
          ),
        )
      return { ok: true }
    }),

  /** Saves any of the artist's fields. */
  update: protectedProcedure
    .input(artistPatchFields.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input
      const [row] = await ctx.db
        .select({ id: schema.artist.id })
        .from(schema.artist)
        .where(
          and(eq(schema.artist.id, id), eq(schema.artist.userId, ctx.user.id)),
        )
        .limit(1)
      if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
      if (Object.keys(fields).length > 0) {
        await ctx.db
          .update(schema.artist)
          .set(fields)
          .where(eq(schema.artist.id, id))
      }
      return { ok: true }
    }),
})
