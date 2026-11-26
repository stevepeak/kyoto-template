import { and, desc, eq, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { protectedProcedure, router } from './trpc'

/**
 * Files attached to songs. Uploading is `POST /api/songs/<songId>/media` and
 * deleting is `DELETE /api/media/<r2Key>`, since both touch R2.
 */
export const songMediaRouter = router({
  /** A song's files, newest first. Each is served at `/api/media/<r2Key>`. */
  list: protectedProcedure
    .input(z.object({ songId: z.string() }))
    .query(async ({ ctx, input }) => {
      return await ctx.db
        .select({
          id: schema.songMedia.id,
          kind: schema.songMedia.kind,
          name: schema.songMedia.name,
          r2Key: schema.songMedia.r2Key,
          contentType: schema.songMedia.contentType,
          sizeBytes: schema.songMedia.sizeBytes,
          createdAt: schema.songMedia.createdAt,
        })
        .from(schema.songMedia)
        .where(
          and(
            eq(schema.songMedia.songId, input.songId),
            eq(schema.songMedia.userId, ctx.user.id),
          ),
        )
        .orderBy(desc(schema.songMedia.createdAt))
    }),

  rename: protectedProcedure
    .input(
      z.object({ id: z.string(), name: z.string().trim().min(1).max(200) }),
    )
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(schema.songMedia)
        .set({ name: input.name })
        .where(
          and(
            eq(schema.songMedia.id, input.id),
            eq(schema.songMedia.userId, ctx.user.id),
          ),
        )
        .returning({ id: schema.songMedia.id })
      if (updated.length === 0) throw new TRPCError({ code: 'NOT_FOUND' })
      return { id: input.id }
    }),
})
