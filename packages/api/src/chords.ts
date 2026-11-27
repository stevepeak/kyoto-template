import { and, asc, eq, schema } from '@app/db'
import { z } from 'zod'

import { bandProcedure, router } from './trpc'

/** Custom chords: the ones a user added beyond the standard catalog in
 * `apps/web/lib/songbook/chord-catalog.ts`. */
export const chordsRouter = router({
  list: bandProcedure.query(async ({ ctx }) => {
    const rows = await ctx.db
      .select({ name: schema.customChord.name })
      .from(schema.customChord)
      .where(eq(schema.customChord.bandId, ctx.band.id))
      .orderBy(asc(schema.customChord.name))
    return rows.map((row) => row.name)
  }),

  /** Adds a chord; adding one that's already there does nothing. The client
   * sends the name as `normalizeChord` spells it. */
  create: bandProcedure
    .input(z.object({ name: z.string().trim().min(1).max(20) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .insert(schema.customChord)
        .values({
          id: crypto.randomUUID(),
          bandId: ctx.band.id,
          name: input.name,
          createdAt: new Date(),
        })
        .onConflictDoNothing({
          target: [schema.customChord.bandId, schema.customChord.name],
        })
      return { name: input.name }
    }),

  delete: bandProcedure
    .input(z.object({ name: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.customChord)
        .where(
          and(
            eq(schema.customChord.bandId, ctx.band.id),
            eq(schema.customChord.name, input.name),
          ),
        )
      return { ok: true }
    }),
})
