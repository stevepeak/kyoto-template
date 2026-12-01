import {
  and,
  asc,
  type DB,
  eq,
  isNull,
  or,
  schema,
  type SQL,
  sql,
} from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { isBandMember } from './band'
import { assetCropsSchema, readAssetImages } from './events'
import { fanFields } from './fans'
import { lyricSheetSchema, pianoVoicingsSchema } from './songs'
import { publicProcedure, router } from './trpc'

/** Most guests one RSVP can bring, counting themselves; `rsvp-form.tsx`
 * mirrors it. */
const MAX_RSVP_GUESTS = 20

/** Every public event read names the band whose site it's on. */
const eventIdInput = z.object({ id: z.string(), handle: z.string() })

/**
 * A live event on `handle`'s site, or any of that band's events for one of
 * its members (their preview). `isMember` says which.
 */
async function readVisibleEvent(
  db: DB,
  args: { eventId: string; handle: string; viewerId: string | null },
) {
  const [row] = await db
    .select({
      id: schema.event.id,
      bandId: schema.event.bandId,
      bandSlug: schema.band.slug,
      bandName: schema.band.name,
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
    .innerJoin(schema.band, eq(schema.band.id, schema.event.bandId))
    .where(
      and(
        eq(schema.event.id, args.eventId),
        eq(schema.band.slug, args.handle.toLowerCase()),
      ),
    )
    .limit(1)
  if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
  const { bandSlug, bandName, ...event } = row
  const isMember = args.viewerId
    ? await isBandMember({ db, userId: args.viewerId, bandId: event.bandId })
    : false
  // Not live reads as missing, so a draft's link gives nothing away.
  if (!event.isLive && !isMember) throw new TRPCError({ code: 'NOT_FOUND' })
  return {
    ...event,
    assetCrops: assetCropsSchema.parse(event.assetCrops),
    assetImages: await readAssetImages(db, { eventId: event.id }),
    band: { slug: bandSlug, name: bandName },
    isMember,
  }
}

/**
 * An event's public page (`<handle>.<ROOT_DOMAIN>/e/<id>`): what anyone with the link sees once
 * the event is live. Never returns contact details — no artist email or
 * phone, no song notes, no who's coming.
 */
export const publicEventsRouter = router({
  /** The page's contents; the owner can read it before it's live. */
  get: publicProcedure.input(eventIdInput).query(async ({ ctx, input }) => {
    const {
      bandId: _bandId,
      isMember: isOwner,
      ...event
    } = await readVisibleEvent(ctx.db, {
      eventId: input.id,
      handle: input.handle,
      viewerId: ctx.user?.id ?? null,
    })

    const [songs, artists, [rsvps]] = await Promise.all([
      event.showSongs
        ? ctx.db
            .select({
              id: schema.song.id,
              title: schema.song.title,
              artist: schema.song.artist,
            })
            .from(schema.eventSong)
            .innerJoin(schema.song, eq(schema.eventSong.songId, schema.song.id))
            .where(eq(schema.eventSong.eventId, event.id))
            .orderBy(asc(schema.eventSong.position))
        : [],
      ctx.db
        .select({
          id: schema.artist.id,
          name: schema.artist.name,
          photoUrl: schema.artist.photoUrl,
          bio: schema.artist.bio,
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
        .orderBy(asc(schema.eventArtist.position)),
      ctx.db
        .select({
          count: sql<number>`coalesce(sum(${schema.eventRsvp.guests}), 0)`,
        })
        .from(schema.eventRsvp)
        .where(eq(schema.eventRsvp.eventId, event.id)),
    ])

    return {
      ...event,
      isOwner,
      songs,
      artists,
      /** Heads coming; `null` when the page doesn't show it. */
      rsvpCount: event.showRsvpCount || isOwner ? (rsvps?.count ?? 0) : null,
    }
  }),

  /**
   * A song on the event's public song list, with its chart, and the songs
   * before and after it in playing order. Only while the list is shown
   * (the owner can always look); never the owner's note on it.
   */
  song: publicProcedure
    .input(
      z.object({ eventId: z.string(), handle: z.string(), songId: z.string() }),
    )
    .query(async ({ ctx, input }) => {
      const event = await readVisibleEvent(ctx.db, {
        eventId: input.eventId,
        handle: input.handle,
        viewerId: ctx.user?.id ?? null,
      })
      if (!event.showSongs && !event.isMember) {
        throw new TRPCError({ code: 'NOT_FOUND' })
      }
      const order = await ctx.db
        .select({ id: schema.song.id, title: schema.song.title })
        .from(schema.eventSong)
        .innerJoin(schema.song, eq(schema.eventSong.songId, schema.song.id))
        .where(eq(schema.eventSong.eventId, event.id))
        .orderBy(asc(schema.eventSong.position))
      const index = order.findIndex((song) => song.id === input.songId)
      if (index === -1) throw new TRPCError({ code: 'NOT_FOUND' })

      const [song] = await ctx.db
        .select({
          id: schema.song.id,
          title: schema.song.title,
          artist: schema.song.artist,
          key: schema.song.key,
          capo: schema.song.capo,
          bpm: schema.song.bpm,
          beatsPerBar: schema.song.beatsPerBar,
          type: schema.song.type,
          youtubeUrl: schema.song.youtubeUrl,
          spotifyUrl: schema.song.spotifyUrl,
          meaning: schema.song.meaning,
          tags: schema.song.tags,
          lyrics: schema.song.lyrics,
          pianoVoicings: schema.song.pianoVoicings,
        })
        .from(schema.song)
        .where(eq(schema.song.id, input.songId))
        .limit(1)
      if (!song) throw new TRPCError({ code: 'NOT_FOUND' })
      // JSON columns are only asserted by Drizzle; check what came back.
      return {
        ...song,
        tags: z.array(z.string()).parse(song.tags),
        lyrics: lyricSheetSchema.nullable().parse(song.lyrics),
        pianoVoicings: pianoVoicingsSchema.parse(song.pianoVoicings),
        event: { id: event.id, name: event.name, icon: event.icon },
        band: event.band,
        position: index + 1,
        songCount: order.length,
        previous: order[index - 1] ?? null,
        next: order[index + 1] ?? null,
      }
    }),

  /**
   * Says "I'm coming": adds the visitor to the band's fans — or finds them
   * there by email, else phone — and marks them attending. RSVPing again
   * updates the guest count.
   * TODO: Turnstile + rate limit, as on the site's other public forms.
   */
  rsvp: publicProcedure
    .input(
      z
        .object({
          eventId: z.string(),
          handle: z.string(),
          name: z.string().trim().min(1).max(200),
          email: fanFields.shape.email,
          phone: fanFields.shape.phone,
          guests: z.number().int().min(1).max(MAX_RSVP_GUESTS).default(1),
        })
        .refine((input) => input.email || input.phone, {
          message: 'Add an email or a phone number',
        }),
    )
    .mutation(async ({ ctx, input }) => {
      const event = await readVisibleEvent(ctx.db, {
        eventId: input.eventId,
        handle: input.handle,
        viewerId: null,
      })
      if (!event.isRsvpOpen) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'RSVPs are closed for this event.',
        })
      }

      const fanId = await findOrAddFan(ctx.db, {
        bandId: event.bandId,
        name: input.name,
        email: input.email,
        phone: input.phone,
      })
      await ctx.db
        .insert(schema.eventRsvp)
        .values({
          eventId: event.id,
          fanId,
          guests: input.guests,
          createdAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.eventRsvp.eventId, schema.eventRsvp.fanId],
          set: { guests: input.guests },
        })
      return { ok: true }
    }),

  /**
   * "Join as a fan": adds the visitor to the band's fans, to hear about new
   * events — deduped against who's already there (`findOrAddFan`). Email and
   * phone are optional.
   * TODO: Turnstile + rate limit, as on the site's other public forms.
   */
  joinFans: publicProcedure
    .input(
      z.object({
        eventId: z.string(),
        handle: z.string(),
        name: z.string().trim().min(1).max(200),
        email: fanFields.shape.email,
        phone: fanFields.shape.phone,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const event = await readVisibleEvent(ctx.db, {
        eventId: input.eventId,
        handle: input.handle,
        viewerId: null,
      })
      await findOrAddFan(ctx.db, {
        bandId: event.bandId,
        name: input.name,
        email: input.email,
        phone: input.phone,
      })
      return { ok: true }
    }),
})

/** Digits only, so "(555) 010-0199" and "555.010.0199" are one phone. */
function phoneDigits(phone: string): string {
  return phone.replaceAll(/\D/g, '')
}

/** `phoneDigits` of the fan's phone, in SQL. */
function fanPhoneDigits(): SQL {
  let expr: SQL = sql`${schema.fan.phone}`
  for (const char of [' ', '-', '(', ')', '.', '+']) {
    expr = sql`replace(${expr}, ${char}, '')`
  }
  return expr
}

/**
 * Dedupes visitors as they come in: the band's fan with this email, else
 * this phone (ignoring punctuation), else this name (ignoring case) — when
 * the visitor gave an email or phone, only a same-named fan with neither.
 * Fills in what the fan didn't have yet, never overwriting what the band
 * wrote. Adds one if none match.
 */
async function findOrAddFan(
  db: DB,
  args: {
    bandId: string
    name: string
    email: string | null
    phone: string | null
  },
): Promise<string> {
  const digits = args.phone ? phoneDigits(args.phone) : ''
  const hasContact = Boolean(args.email || digits)
  const sameName = sql`lower(${schema.fan.name}) = lower(${args.name})`
  const candidates = await db
    .select({
      id: schema.fan.id,
      name: schema.fan.name,
      email: schema.fan.email,
      phone: schema.fan.phone,
    })
    .from(schema.fan)
    .where(
      and(
        eq(schema.fan.bandId, args.bandId),
        or(
          args.email ? eq(schema.fan.email, args.email) : undefined,
          digits ? eq(fanPhoneDigits(), digits) : undefined,
          hasContact
            ? and(sameName, isNull(schema.fan.email), isNull(schema.fan.phone))
            : sameName,
        ),
      ),
    )
    .orderBy(asc(schema.fan.createdAt))

  const existing =
    candidates.find((fan) => args.email && fan.email === args.email) ??
    candidates.find(
      (fan) => digits && fan.phone && phoneDigits(fan.phone) === digits,
    ) ??
    candidates[0]

  if (!existing) {
    const id = crypto.randomUUID()
    await db.insert(schema.fan).values({
      id,
      bandId: args.bandId,
      name: args.name,
      email: args.email,
      phone: args.phone,
      createdAt: new Date(),
    })
    return id
  }
  const fill = {
    ...(existing.name ? {} : { name: args.name }),
    ...(existing.email || !args.email ? {} : { email: args.email }),
    ...(existing.phone || !args.phone ? {} : { phone: args.phone }),
  }
  if (Object.keys(fill).length > 0) {
    await db.update(schema.fan).set(fill).where(eq(schema.fan.id, existing.id))
  }
  return existing.id
}
