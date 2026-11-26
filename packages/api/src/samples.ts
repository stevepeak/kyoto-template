import { and, asc, eq, schema } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { optionalText } from './fields'
import { protectedProcedure, router } from './trpc'

/** A scientific pitch name `Tone.Sampler` understands, e.g. `C4` or `F#3`. */
const noteSchema = z
  .string()
  .trim()
  .regex(/^[A-G][#b]?[0-8]$/, 'Use a pitch like C4 or F#3')

/** What a sample is: a note, a chord or a named riff (see `schema.sample`). */
export const sampleLabelSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('note'), note: noteSchema }),
  z.object({
    kind: z.literal('chord'),
    chord: z.string().trim().min(1).max(20),
  }),
  z.object({
    kind: z.literal('riff'),
    name: z.string().trim().min(1).max(100),
  }),
])
export type SampleLabel = z.infer<typeof sampleLabelSchema>

/** A label as the `sample` row's columns; notes and chords are named by it. */
export function sampleLabelColumns(label: SampleLabel): {
  kind: SampleLabel['kind']
  name: string
  note: string | null
  chord: string | null
} {
  switch (label.kind) {
    case 'note':
      return { kind: 'note', name: label.note, note: label.note, chord: null }
    case 'chord':
      return {
        kind: 'chord',
        name: label.chord,
        note: null,
        chord: label.chord,
      }
    case 'riff':
      return { kind: 'riff', name: label.name, note: null, chord: null }
  }
}

const instrumentFields = z.object({
  name: z.string().trim().min(1).max(100),
  /** e.g. `D minor` for a hang drum; empty when it plays in any key. */
  key: optionalText(30).default(null),
})

export const samplesRouter = router({
  /** The signed-in user's samples, A–Z. Audio is at `/api/samples/<r2Key>`. */
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.sample.id,
        name: schema.sample.name,
        instrumentId: schema.sample.instrumentId,
        kind: schema.sample.kind,
        r2Key: schema.sample.r2Key,
        durationMs: schema.sample.durationMs,
        note: schema.sample.note,
        chord: schema.sample.chord,
        createdAt: schema.sample.createdAt,
      })
      .from(schema.sample)
      .where(eq(schema.sample.userId, ctx.user.id))
      .orderBy(asc(schema.sample.kind), asc(schema.sample.name))
  }),

  /** Changes what a sample is — its pitch, chord or riff name. Its audio and
   * instrument are fixed by `POST /api/samples`. */
  update: protectedProcedure
    .input(z.object({ id: z.string(), label: sampleLabelSchema }))
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db
        .update(schema.sample)
        .set(sampleLabelColumns(input.label))
        .where(
          and(
            eq(schema.sample.id, input.id),
            eq(schema.sample.userId, ctx.user.id),
          ),
        )
        .returning({ id: schema.sample.id })
      if (updated.length === 0) throw new TRPCError({ code: 'NOT_FOUND' })
      return { id: input.id }
    }),

  /**
   * Deletes a sample's row and returns its R2 key: the caller deletes the
   * audio (this package has no R2). Rows first, so a row never points at
   * deleted audio. The web app deletes by `DELETE /api/samples/<r2Key>`.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(schema.sample)
        .where(
          and(
            eq(schema.sample.id, input.id),
            eq(schema.sample.userId, ctx.user.id),
          ),
        )
        .returning({ r2Key: schema.sample.r2Key })
      if (!deleted) throw new TRPCError({ code: 'NOT_FOUND' })
      return { r2Key: deleted.r2Key }
    }),
})

export const instrumentsRouter = router({
  list: protectedProcedure.query(async ({ ctx }) => {
    return await ctx.db
      .select({
        id: schema.instrument.id,
        name: schema.instrument.name,
        key: schema.instrument.key,
      })
      .from(schema.instrument)
      .where(eq(schema.instrument.userId, ctx.user.id))
      .orderBy(asc(schema.instrument.name))
  }),

  create: protectedProcedure
    .input(instrumentFields)
    .mutation(async ({ ctx, input }) => {
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.instrument).values({
        ...input,
        id,
        userId: ctx.user.id,
        createdAt: new Date(),
      })
      return { id }
    }),

  update: protectedProcedure
    .input(instrumentFields.extend({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input
      const updated = await ctx.db
        .update(schema.instrument)
        .set(fields)
        .where(
          and(
            eq(schema.instrument.id, id),
            eq(schema.instrument.userId, ctx.user.id),
          ),
        )
        .returning({ id: schema.instrument.id })
      if (updated.length === 0) throw new TRPCError({ code: 'NOT_FOUND' })
      return { id }
    }),
  // Deleting one also deletes its samples' audio, so it's
  // `DELETE /api/instruments/<id>`.
})
