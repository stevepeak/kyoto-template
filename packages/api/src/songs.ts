import { and, asc, eq, schema, sql } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText, optionalUrl, patchShape } from './fields'
import { saveTags, tagName } from './tags'
import { protectedProcedure, router } from './trpc'

// Chords and syllables may sit before their line starts, as a pickup.
const timedStep = z.number().int().min(-100).max(1_000)

const chordSchema = z.object({
  id: z.string().max(64),
  name: z.string().trim().min(1).max(20),
  at: z.number().int().min(0).max(1_000),
  step: timedStep,
})

const syllableTimeSchema = z.object({
  at: z.number().int().min(0).max(1_000),
  step: timedStep,
})

const strokeSchema = z.object({
  step: z.number().int().min(0).max(1_000),
  direction: z.enum(schema.STROKE_DIRECTIONS),
})

const lyricLineSchema = z.object({
  id: z.string().max(64),
  text: z.string().max(500),
  chords: z.array(chordSchema).max(100),
  section: z.string().trim().max(50).nullable(),
  // Lines saved before per-line pronunciation have none.
  pronunciation: z.string().trim().max(500).nullable().default(null),
  // Lines saved before alternate lyrics and notes have none.
  alt: z.string().trim().max(1_000).nullable().default(null),
  note: z.string().trim().max(200).nullable().default(null),
  // Lines saved before the Rhythm view have no syllables or timing.
  splits: z.array(z.number().int().min(0).max(1_000)).max(500).default([]),
  timing: z.array(syllableTimeSchema).max(500).default([]),
  // Lines saved before strumming have no strokes.
  strokes: z.array(strokeSchema).max(500).default([]),
  // Lines saved before per-line bars were all two bars long.
  bars: z.number().int().min(1).max(16).default(2),
})

/** Validates lyrics both from the client and when read back from D1. */
export const lyricSheetSchema = z.object({
  lines: z.array(lyricLineSchema).max(1_000),
})

/** Piano voicings by chord name: MIDI notes, low to high (A0–C8). */
export const pianoVoicingsSchema = z
  .record(
    z.string().trim().min(1).max(20),
    z.array(z.number().int().min(21).max(108)).min(1).max(8),
  )
  .refine((voicings) => Object.keys(voicings).length <= 200, {
    message: 'Too many piano voicings',
  })

export const songFields = z.object({
  title: z.string().trim().min(1).max(200),
  artist: optionalText(200),
  key: optionalText(10),
  /** 0 is "no capo" chosen; `null` is never picked, so one is suggested. */
  capo: z.number().int().min(0).max(11).nullable().default(null),
  // The metronome's range (`apps/web/components/songbook/playback-store.ts`).
  bpm: z.number().int().min(30).max(240).nullable().default(null),
  /** The time signature: quarter-note beats in a bar, e.g. 3 for 3/4. */
  beatsPerBar: z.number().int().min(2).max(7).default(4),
  barsPerRow: z.number().int().min(1).max(8).default(2),
  type: z.enum(schema.SONG_TYPES).nullable().default(null),
  youtubeUrl: optionalUrl.default(null),
  spotifyUrl: optionalUrl.default(null),
  recordingUrl: optionalUrl.default(null),
  /** Listed on the public home page. */
  isPublic: z.boolean().default(false),
  /** Markdown: "About this song". */
  meaning: optionalText(5_000),
  tags: z
    .array(tagName)
    .max(30)
    .transform((tags) => [...new Set(tags)])
    .default([]),
  /** `null` when the song has no lyrics yet. */
  lyrics: lyricSheetSchema.nullable().default(null),
  pianoVoicings: pianoVoicingsSchema.default({}),
})

/** A song's fields, each optional: the ones left out stay as they are. */
export const songPatchFields = z.object(patchShape(songFields.shape))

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
        type: schema.song.type,
        isPublic: schema.song.isPublic,
        tags: schema.song.tags,
        hasLyrics: sql<boolean>`${schema.song.lyrics} is not null`.mapWith(
          Boolean,
        ),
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
    // JSON columns are only asserted by Drizzle; check what came back.
    return {
      ...song,
      tags: z.array(z.string()).parse(song.tags),
      lyrics: lyricSheetSchema.nullable().parse(song.lyrics),
      pianoVoicings: pianoVoicingsSchema.parse(song.pianoVoicings),
    }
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
      await saveTags({ db: ctx.db, userId: ctx.user.id, names: input.tags })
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
      await saveTags({ db: ctx.db, userId: ctx.user.id, names: fields.tags })
      return { id }
    }),

  /** Changes only the fields passed (the MCP's `update_song`). */
  patch: protectedProcedure
    .input(songPatchFields.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input
      const updated = await ctx.db
        .update(schema.song)
        .set({ ...fields, updatedAt: new Date() })
        .where(and(eq(schema.song.id, id), eq(schema.song.userId, ctx.user.id)))
        .returning({ id: schema.song.id })
      if (updated.length === 0) throw new TRPCError({ code: 'NOT_FOUND' })
      if (fields.tags) {
        await saveTags({ db: ctx.db, userId: ctx.user.id, names: fields.tags })
      }
      return { id }
    }),

  /** Adds and removes tags on many songs at once; other tags are kept. */
  retag: protectedProcedure
    .input(
      z.object({
        ids: z.array(z.string()).min(1).max(500),
        add: z.array(tagName).max(20).default([]),
        remove: z.array(z.string()).max(20).default([]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Filtered here: an `inArray` of ids would pass D1's 100 bound params.
      const ids = new Set(input.ids)
      const songs = (
        await ctx.db
          .select({ id: schema.song.id, tags: schema.song.tags })
          .from(schema.song)
          .where(eq(schema.song.userId, ctx.user.id))
      ).filter((song) => ids.has(song.id))
      const now = new Date()
      const updates = songs.flatMap((song) => {
        const tags = [
          ...new Set([
            ...song.tags.filter((t) => !input.remove.includes(t)),
            ...input.add,
          ]),
        ]
        const isSame =
          tags.length === song.tags.length &&
          tags.every((t) => song.tags.includes(t))
        return isSame
          ? []
          : [
              ctx.db
                .update(schema.song)
                .set({ tags, updatedAt: now })
                .where(eq(schema.song.id, song.id)),
            ]
      })
      const [first, ...rest] = updates
      if (first !== undefined) await ctx.db.batch([first, ...rest])
      await saveTags({ db: ctx.db, userId: ctx.user.id, names: input.add })
      return { updated: updates.length }
    }),

  /** Also removes the song from every event it was chosen for. */
  delete: protectedProcedure
    .input(songIdInput)
    .mutation(async ({ ctx, input }) => {
      // TODO: `song_media` rows cascade, but their R2 objects are left behind;
      // move this to a `DELETE /api/songs/<id>` route that clears MEDIA too.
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
