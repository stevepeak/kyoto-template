import { and, asc, type DB, eq, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { protectedProcedure, router } from './trpc'

export const tagName = z.string().trim().min(1).max(40)

/** Saves tags so they can be managed and picked again; existing ones are
 * left alone. */
export async function saveTags(args: {
  db: DB
  userId: string
  names: string[]
}) {
  if (args.names.length === 0) return
  const now = new Date()
  await args.db
    .insert(schema.songTag)
    .values(
      args.names.map((name) => ({
        id: crypto.randomUUID(),
        userId: args.userId,
        name,
        createdAt: now,
      })),
    )
    .onConflictDoNothing({
      target: [schema.songTag.userId, schema.songTag.name],
    })
}

/** Rewrites `from` on every song of the user: to `to`, or away when `null`. */
async function retagSongs(args: {
  db: DB
  userId: string
  from: string
  to: string | null
}) {
  const songs = await args.db
    .select({ id: schema.song.id, tags: schema.song.tags })
    .from(schema.song)
    .where(eq(schema.song.userId, args.userId))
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
  list: protectedProcedure.query(async ({ ctx }) => {
    const [tags, songs] = await Promise.all([
      ctx.db
        .select({
          id: schema.songTag.id,
          name: schema.songTag.name,
          color: schema.songTag.color,
          icon: schema.songTag.icon,
        })
        .from(schema.songTag)
        .where(eq(schema.songTag.userId, ctx.user.id))
        .orderBy(asc(schema.songTag.name)),
      ctx.db
        .select({ tags: schema.song.tags })
        .from(schema.song)
        .where(eq(schema.song.userId, ctx.user.id)),
    ])
    const counts = new Map<string, number>()
    for (const song of songs) {
      for (const tag of song.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return tags.map((tag) => ({ ...tag, songCount: counts.get(tag.name) ?? 0 }))
  }),

  create: protectedProcedure
    .input(z.object({ name: tagName }))
    .mutation(async ({ ctx, input }) => {
      await saveTags({ db: ctx.db, userId: ctx.user.id, names: [input.name] })
      return { name: input.name }
    }),

  /** Changes a tag's name, colour or icon. A new name is applied to every
   * song too; renaming onto an existing tag merges into that one. */
  update: protectedProcedure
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
        eq(schema.songTag.userId, ctx.user.id),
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
                  eq(schema.songTag.userId, ctx.user.id),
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
          userId: ctx.user.id,
          from: tag.name,
          to: rename,
        })
      }
      return { ok: true }
    }),

  /** Deletes the tag and takes it off every song. */
  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const [tag] = await ctx.db
        .delete(schema.songTag)
        .where(
          and(
            eq(schema.songTag.id, input.id),
            eq(schema.songTag.userId, ctx.user.id),
          ),
        )
        .returning({ name: schema.songTag.name })
      if (tag) {
        await retagSongs({
          db: ctx.db,
          userId: ctx.user.id,
          from: tag.name,
          to: null,
        })
      }
      return { ok: true }
    }),
})
