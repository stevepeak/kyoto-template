import { and, asc, type DB, eq, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { bandProcedure, router } from './trpc'

export const tagName = z.string().trim().min(1).max(40)

/** Saves tags so they can be managed and picked again; existing ones are
 * left alone. */
export async function saveTags(args: {
  db: DB
  bandId: string
  names: string[]
}) {
  if (args.names.length === 0) return
  const now = new Date()
  await args.db
    .insert(schema.songTag)
    .values(
      args.names.map((name) => ({
        id: crypto.randomUUID(),
        bandId: args.bandId,
        name,
        createdAt: now,
      })),
    )
    .onConflictDoNothing({
      target: [schema.songTag.bandId, schema.songTag.name],
    })
}

/** Rewrites `from` on every song of the user: to `to`, or away when `null`. */
async function retagSongs(args: {
  db: DB
  bandId: string
  from: string
  to: string | null
}) {
  const songs = await args.db
    .select({ id: schema.song.id, tags: schema.song.tags })
    .from(schema.song)
    .where(eq(schema.song.bandId, args.bandId))
  const updates = songs
    .filter((song) => song.tags.includes(args.from))
    .map((song) => {
      const tags = song.tags.flatMap((t) => {
        return t === args.from ? (args.to === null ? [] : [args.to]) : [t]
      })
      return args.db
        .update(schema.song)
        .set({ tags: [...new Set(tags)] })
        .where(eq(schema.song.id, song.id))
    })
  const [first, ...rest] = updates
  if (first !== undefined) await args.db.batch([first, ...rest])
}

/** The user's saved song tags. */
export const tagsRouter = router({
  /** A–Z, with how many songs carry each. */
  list: bandProcedure.query(async ({ ctx }) => {
    const [tags, songs] = await Promise.all([
      ctx.db
        .select({
          id: schema.songTag.id,
          name: schema.songTag.name,
          color: schema.songTag.color,
          icon: schema.songTag.icon,
        })
        .from(schema.songTag)
        .where(eq(schema.songTag.bandId, ctx.band.id))
        .orderBy(asc(schema.songTag.name)),
      ctx.db
        .select({ tags: schema.song.tags })
        .from(schema.song)
        .where(eq(schema.song.bandId, ctx.band.id)),
    ])
    const counts = new Map<string, number>()
    for (const song of songs) {
      for (const tag of song.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return tags.map((tag) => ({ ...tag, songCount: counts.get(tag.name) ?? 0 }))
  }),

  create: bandProcedure
    .input(z.object({ name: tagName }))
    .mutation(async ({ ctx, input }) => {
      await saveTags({ db: ctx.db, bandId: ctx.band.id, names: [input.name] })
      return { name: input.name }
    }),

  /** Changes a tag's name, colour or icon. A new name is applied to every
   * song too; renaming onto an existing tag merges into that one. */
  update: bandProcedure
    .input(
      z.object({
        id: z.string(),
        name: tagName.optional(),
        color: z.enum(schema.TAG_COLORS).optional(),
        icon: z.enum(schema.TAG_ICONS).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const where = and(
        eq(schema.songTag.id, input.id),
        eq(schema.songTag.bandId, ctx.band.id),
      )
      const [tag] = await ctx.db
        .select({ name: schema.songTag.name })
        .from(schema.songTag)
        .where(where)
        .limit(1)
      if (!tag) throw new TRPCError({ code: 'NOT_FOUND' })

      const rename =
        input.name !== undefined && input.name !== tag.name ? input.name : null
      const [target] =
        rename === null
          ? []
          : await ctx.db
              .select({ id: schema.songTag.id })
              .from(schema.songTag)
              .where(
                and(
                  eq(schema.songTag.bandId, ctx.band.id),
                  eq(schema.songTag.name, rename),
                ),
              )
              .limit(1)

      const changes = {
        ...(rename !== null && { name: rename }),
        ...(input.color && { color: input.color }),
        ...(input.icon && { icon: input.icon }),
      }
      if (target) {
        // Merging: the existing tag keeps its own look.
        await ctx.db.delete(schema.songTag).where(where)
      } else if (Object.keys(changes).length > 0) {
        await ctx.db.update(schema.songTag).set(changes).where(where)
      }
      if (rename !== null) {
        await retagSongs({
          db: ctx.db,
          bandId: ctx.band.id,
          from: tag.name,
          to: rename,
        })
      }
      return { ok: true }
    }),

  /** Deletes the tag and takes it off every song. */
  delete: bandProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const [tag] = await ctx.db
        .delete(schema.songTag)
        .where(
          and(
            eq(schema.songTag.id, input.id),
            eq(schema.songTag.bandId, ctx.band.id),
          ),
        )
        .returning({ name: schema.songTag.name })
      if (tag) {
        await retagSongs({
          db: ctx.db,
          bandId: ctx.band.id,
          from: tag.name,
          to: null,
        })
      }
      return { ok: true }
    }),
})
