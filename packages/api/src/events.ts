import { and, asc, type DB, desc, eq, inArray, schema, sql } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { addSuggestedTodos } from './event-todos'
import { optionalText, optionalUrl, patchShape } from './fields'
import { lyricSheetSchema } from './songs'
import { bandProcedure, router } from './trpc'

/**
 * Songs per event. Keeps `setSongs` inside D1's 100 bound parameters per
 * statement (4 per inserted row) without chunking.
 */
export const MAX_EVENT_SONGS = 25

/** Artists per event; 3 bound parameters per inserted row. */
export const MAX_EVENT_ARTISTS = 30

/** Longer than this and Facebook, X and iMessage cut the preview anyway.
 * `event-share-menu.tsx` mirrors these. */
const SHARE_TITLE_MAX = 100
const SHARE_DESCRIPTION_MAX = 300

const percent = z.number().int().min(0).max(100)

/** Each asset's crop, as `event.assetCrops` stores it. */
export const assetCropsSchema = z
  .partialRecord(
    z.enum(schema.EVENT_ASSET_KINDS),
    z.object({ x: percent, y: percent }),
  )
  .default({})

/** The images uploaded for an event's assets, by kind. */
export async function readAssetImages(
  db: DB,
  args: { eventId: string },
): Promise<Partial<Record<schema.EventAssetKind, string>>> {
  const rows = await db
    .select({
      kind: schema.eventAssetImage.kind,
      url: schema.eventAssetImage.url,
    })
    .from(schema.eventAssetImage)
    .where(eq(schema.eventAssetImage.eventId, args.eventId))
  return Object.fromEntries(rows.map((row) => [row.kind, row.url]))
}

export const eventFields = z.object({
  name: z.string().trim().min(1).max(200),
  /** One emoji; a flag or family sequence runs to a couple dozen units. */
  icon: optionalText(32).default(null),
  /** Markdown. */
  description: optionalText(20_000).default(null),
  /** Which part of the cover shows when cropped: % from its top. */
  coverPosition: percent.default(50),
  /** Where each asset's crop of its image sits. */
  assetCrops: assetCropsSchema,
  /** `YYYY-MM-DD`, or `null` when not scheduled yet. */
  date: z.iso.date().nullable(),
  time: optionalText(50).default(null),
  location: optionalText(200).default(null),
  link: optionalUrl.default(null),
  mapsUrl: optionalUrl.default(null),
  youtubeUrl: optionalUrl.default(null),
  venmoUrl: optionalUrl.default(null),
  linkTitle: optionalText(80).default(null),
  mapsTitle: optionalText(80).default(null),
  youtubeTitle: optionalText(80).default(null),
  venmoTitle: optionalText(80).default(null),
  /** The public page (`/e/<id>`) is up. */
  isLive: z.boolean().default(false),
  showSongs: z.boolean().default(false),
  isRsvpOpen: z.boolean().default(true),
  showRsvpCount: z.boolean().default(false),
  /** Link-preview overrides; `null` uses the name and description. */
  shareTitle: optionalText(SHARE_TITLE_MAX).default(null),
  shareDescription: optionalText(SHARE_DESCRIPTION_MAX).default(null),
  shareImage: z.enum(schema.SHARE_IMAGES).default('cover'),
})

/** Every event field optional, for a patch. */
export const eventPatchFields = z.object(patchShape(eventFields.shape))

const eventIdInput = z.object({ id: z.string() })

async function assertOwnsEvent(
  db: DB,
  args: { eventId: string; bandId: string },
): Promise<void> {
  const [row] = await db
    .select({ id: schema.event.id })
    .from(schema.event)
    .where(
      and(
        eq(schema.event.id, args.eventId),
        eq(schema.event.bandId, args.bandId),
      ),
    )
    .limit(1)
  if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
}

export const eventsRouter = router({
  /** The signed-in user's events, newest date first (undated ones last). */
  list: bandProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.event.id,
        name: schema.event.name,
        date: schema.event.date,
        time: schema.event.time,
        location: schema.event.location,
        link: schema.event.link,
        songCount: sql<number>`(select count(*) from event_song es where es.event_id = event.id)`,
        todoCount: sql<number>`(select count(*) from event_todo et where et.event_id = event.id)`,
        todoDoneCount: sql<number>`(select count(*) from event_todo et where et.event_id = event.id and et.is_done = 1)`,
      })
      .from(schema.event)
      .where(eq(schema.event.bandId, ctx.band.id))
      .orderBy(desc(schema.event.date), desc(schema.event.createdAt))
  }),

  /** An event with its songs in playing order — also what the sheet prints. */
  get: bandProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    const [event] = await ctx.db
      .select({
        id: schema.event.id,
        name: schema.event.name,
        icon: schema.event.icon,
        coverUrl: schema.event.coverUrl,
        coverPosition: schema.event.coverPosition,
        assetCrops: schema.event.assetCrops,
        description: schema.event.description,
        date: schema.event.date,
        time: schema.event.time,
        location: schema.event.location,
        link: schema.event.link,
        mapsUrl: schema.event.mapsUrl,
        youtubeUrl: schema.event.youtubeUrl,
        venmoUrl: schema.event.venmoUrl,
        linkTitle: schema.event.linkTitle,
        mapsTitle: schema.event.mapsTitle,
        youtubeTitle: schema.event.youtubeTitle,
        venmoTitle: schema.event.venmoTitle,
        isLive: schema.event.isLive,
        showSongs: schema.event.showSongs,
        isRsvpOpen: schema.event.isRsvpOpen,
        showRsvpCount: schema.event.showRsvpCount,
        shareTitle: schema.event.shareTitle,
        shareDescription: schema.event.shareDescription,
        shareImage: schema.event.shareImage,
      })
      .from(schema.event)
      .where(
        and(
          eq(schema.event.id, input.id),
          eq(schema.event.bandId, ctx.band.id),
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
        bpm: schema.song.bpm,
        beatsPerBar: schema.song.beatsPerBar,
        capo: schema.song.capo,
        meaning: schema.song.meaning,
        lyrics: schema.song.lyrics,
        note: schema.eventSong.note,
      })
      .from(schema.eventSong)
      .innerJoin(schema.song, eq(schema.eventSong.songId, schema.song.id))
      .where(eq(schema.eventSong.eventId, event.id))
      .orderBy(asc(schema.eventSong.position))
    const artists = await ctx.db
      .select({
        id: schema.artist.id,
        name: schema.artist.name,
        photoUrl: schema.artist.photoUrl,
        instagramUrl: schema.artist.instagramUrl,
        facebookUrl: schema.artist.facebookUrl,
        youtubeUrl: schema.artist.youtubeUrl,
        spotifyUrl: schema.artist.spotifyUrl,
        websiteUrl: schema.artist.websiteUrl,
      })
      .from(schema.eventArtist)
      .innerJoin(
        schema.artist,
        eq(schema.eventArtist.artistId, schema.artist.id),
      )
      .where(eq(schema.eventArtist.eventId, event.id))
      .orderBy(asc(schema.eventArtist.position))
    const rsvps = await ctx.db
      .select({
        fanId: schema.fan.id,
        name: schema.fan.name,
        email: schema.fan.email,
        phone: schema.fan.phone,
        guests: schema.eventRsvp.guests,
      })
      .from(schema.eventRsvp)
      .innerJoin(schema.fan, eq(schema.eventRsvp.fanId, schema.fan.id))
      .where(eq(schema.eventRsvp.eventId, event.id))
      .orderBy(asc(schema.eventRsvp.createdAt))
    const assetImages = await readAssetImages(ctx.db, { eventId: event.id })
    // JSON columns are only asserted by Drizzle; check what came back.
    return {
      ...event,
      assetCrops: assetCropsSchema.parse(event.assetCrops),
      assetImages,
      artists,
      rsvps,
      songs: songs.map((song) => ({
        ...song,
        lyrics: lyricSheetSchema.nullable().parse(song.lyrics),
      })),
    }
  }),

  create: bandProcedure.input(eventFields).mutation(async ({ ctx, input }) => {
    const id = crypto.randomUUID()
    await ctx.db.insert(schema.event).values({
      ...input,
      id,
      bandId: ctx.band.id,
      createdAt: new Date(),
    })
    await addSuggestedTodos(ctx.db, { eventId: id, startAt: 0 })
    return { id }
  }),

  // TODO: delete the event's cover image from R2 too (`apps/web` owns the
  // bucket; `DELETE /api/events/<id>/cover` does it for a single cover).
  delete: bandProcedure.input(eventIdInput).mutation(async ({ ctx, input }) => {
    await ctx.db
      .delete(schema.event)
      .where(
        and(
          eq(schema.event.id, input.id),
          eq(schema.event.bandId, ctx.band.id),
        ),
      )
    return { ok: true }
  }),

  /**
   * Appends songs to the end of the event's list; songs already on it stay
   * where they are.
   */
  addSongs: bandProcedure
    .input(
      z.object({
        id: z.string(),
        songIds: z.array(z.string()).min(1).max(MAX_EVENT_SONGS),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      await assertOwnsEvent(ctx.db, { eventId: input.id, bandId: ctx.band.id })
      const current = await ctx.db
        .select({
          songId: schema.eventSong.songId,
          note: schema.eventSong.note,
        })
        .from(schema.eventSong)
        .where(eq(schema.eventSong.eventId, input.id))
        .orderBy(asc(schema.eventSong.position))
      const added = [...new Set(input.songIds)].filter((songId) => {
        return !current.some((song) => song.songId === songId)
      })
      if (added.length === 0) return { added: 0 }
      if (current.length + added.length > MAX_EVENT_SONGS) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `An event holds up to ${MAX_EVENT_SONGS} songs; this one has ${current.length}.`,
        })
      }
      await setSongs(ctx.db, {
        eventId: input.id,
        bandId: ctx.band.id,
        songs: [...current, ...added.map((songId) => ({ songId, note: null }))],
      })
      return { added: added.length }
    }),

  /**
   * Saves the event page: any of its fields, and — when given — the whole
   * song list, in playing order, with each song's note, and the whole list
   * of artists playing, in billing order.
   */
  update: bandProcedure
    .input(
      z.object({
        id: z.string(),
        ...eventPatchFields.shape,
        songs: z
          .array(z.object({ songId: z.string(), note: optionalText(4000) }))
          .max(MAX_EVENT_SONGS)
          .optional(),
        artistIds: z.array(z.string()).max(MAX_EVENT_ARTISTS).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, songs, artistIds, ...fields } = input
      await assertOwnsEvent(ctx.db, { eventId: id, bandId: ctx.band.id })
      if (Object.keys(fields).length > 0) {
        await ctx.db
          .update(schema.event)
          .set(fields)
          .where(eq(schema.event.id, id))
      }
      if (songs)
        await setSongs(ctx.db, { eventId: id, bandId: ctx.band.id, songs })
      if (artistIds) {
        await setArtists(ctx.db, {
          eventId: id,
          bandId: ctx.band.id,
          artistIds,
        })
      }
      return { ok: true }
    }),
})

/** Replaces the event's song list; the array order is the playing order. */
async function setSongs(
  db: DB,
  args: {
    eventId: string
    bandId: string
    songs: { songId: string; note: string | null }[]
  },
): Promise<void> {
  // A song listed twice keeps its first place.
  const seen = new Set<string>()
  const songs = args.songs.filter((song) => {
    if (seen.has(song.songId)) return false
    seen.add(song.songId)
    return true
  })
  const songIds = songs.map((s) => s.songId)
  if (songIds.length > 0) {
    const owned = await db
      .select({ id: schema.song.id })
      .from(schema.song)
      .where(
        and(
          eq(schema.song.bandId, args.bandId),
          inArray(schema.song.id, songIds),
        ),
      )
    if (owned.length !== songIds.length) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
  }

  const clear = db
    .delete(schema.eventSong)
    .where(eq(schema.eventSong.eventId, args.eventId))
  if (songs.length === 0) {
    await clear
    return
  }
  await db.batch([
    clear,
    db.insert(schema.eventSong).values(
      songs.map((song, position) => ({
        eventId: args.eventId,
        songId: song.songId,
        position,
        note: song.note,
      })),
    ),
  ])
}

/** Replaces the event's artists; the array order is the billing order. */
async function setArtists(
  db: DB,
  args: { eventId: string; bandId: string; artistIds: string[] },
): Promise<void> {
  // An artist listed twice keeps their first place.
  const artistIds = [...new Set(args.artistIds)]
  if (artistIds.length > 0) {
    const owned = await db
      .select({ id: schema.artist.id })
      .from(schema.artist)
      .where(
        and(
          eq(schema.artist.bandId, args.bandId),
          inArray(schema.artist.id, artistIds),
        ),
      )
    if (owned.length !== artistIds.length) {
      throw new TRPCError({ code: 'NOT_FOUND' })
    }
  }

  const clear = db
    .delete(schema.eventArtist)
    .where(eq(schema.eventArtist.eventId, args.eventId))
  if (artistIds.length === 0) {
    await clear
    return
  }
  await db.batch([
    clear,
    db.insert(schema.eventArtist).values(
      artistIds.map((artistId, position) => ({
        eventId: args.eventId,
        artistId,
        position,
      })),
    ),
  ])
}
