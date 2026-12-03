import { and, asc, eq, ne, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { bandProcedure, router } from './trpc'

const hexSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #c89b3c')
  .transform((hex) => hex.toLowerCase())

/** A Google Fonts family name, e.g. `Cormorant Garamond`. */
const googleFamilySchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9 ]{0,59}$/i, 'Use a Google Fonts family name')

/** The stylesheet that loads a Google Font's regular weight. */
function googleFontUrl(args: { family: string }): string {
  return `https://fonts.googleapis.com/css2?family=${args.family.replaceAll(' ', '+')}&display=swap`
}

/**
 * The band's brand kit: Google Fonts, logos and design elements (images are
 * uploaded and removed by `/api/brand-assets`) and its colours.
 */
export const brandRouter = router({
  /** Everything in the kit, oldest first, and the style guide (`null` until written). */
  get: bandProcedure.query(async ({ ctx }) => {
    const [assets, colors, [guide]] = await Promise.all([
      ctx.db
        .select({
          id: schema.brandAsset.id,
          kind: schema.brandAsset.kind,
          name: schema.brandAsset.name,
          url: schema.brandAsset.url,
        })
        .from(schema.brandAsset)
        .where(eq(schema.brandAsset.bandId, ctx.band.id))
        .orderBy(asc(schema.brandAsset.createdAt)),
      ctx.db
        .select({ id: schema.brandColor.id, hex: schema.brandColor.hex })
        .from(schema.brandColor)
        .where(eq(schema.brandColor.bandId, ctx.band.id))
        .orderBy(asc(schema.brandColor.createdAt)),
      ctx.db
        .select({ markdown: schema.brandGuide.markdown })
        .from(schema.brandGuide)
        .where(eq(schema.brandGuide.bandId, ctx.band.id))
        .limit(1),
    ])
    return { assets, colors, guide: guide?.markdown ?? null }
  }),

  /** Replaces the style guide; empty text removes it. */
  setGuide: bandProcedure
    .input(z.object({ markdown: z.string().trim().max(20_000) }))
    .mutation(async ({ ctx, input }) => {
      if (!input.markdown) {
        await ctx.db
          .delete(schema.brandGuide)
          .where(eq(schema.brandGuide.bandId, ctx.band.id))
        return
      }
      const updatedAt = new Date()
      await ctx.db
        .insert(schema.brandGuide)
        .values({ bandId: ctx.band.id, markdown: input.markdown, updatedAt })
        .onConflictDoUpdate({
          target: schema.brandGuide.bandId,
          set: { markdown: input.markdown, updatedAt },
        })
    }),

  /**
   * Adds a Google Font by family name — linked from Google, not uploaded.
   * The editor checks it loads before calling this.
   */
  addGoogleFont: bandProcedure
    .input(z.object({ family: googleFamilySchema }))
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.brandAsset).values({
        id,
        bandId: ctx.band.id,
        kind: 'font',
        name: input.family,
        url: googleFontUrl({ family: input.family }),
        createdAt: new Date(),
      })
      return { id }
    }),

  /** Renames a logo or design element. */
  renameAsset: bandProcedure
    .input(
      z.object({ id: z.string(), name: z.string().trim().min(1).max(100) }),
    )
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .update(schema.brandAsset)
        .set({ name: input.name })
        .where(
          and(
            eq(schema.brandAsset.id, input.id),
            eq(schema.brandAsset.bandId, ctx.band.id),
            // A font's name is its Google Fonts family; renaming would break it.
            ne(schema.brandAsset.kind, 'font'),
          ),
        )
        .returning({ id: schema.brandAsset.id })
      if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
    }),

  addColor: bandProcedure
    .input(z.object({ hex: hexSchema }))
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.brandColor).values({
        id,
        bandId: ctx.band.id,
        hex: input.hex,
        createdAt: new Date(),
      })
      return { id }
    }),

  removeColor: bandProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(schema.brandColor)
        .where(
          and(
            eq(schema.brandColor.id, input.id),
            eq(schema.brandColor.bandId, ctx.band.id),
          ),
        )
    }),
})
