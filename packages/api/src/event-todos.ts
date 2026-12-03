import { and, asc, type DB, eq, schema, sql } from '@app/db'
import { TRPCError } from '@trpc/server'
import { z } from 'zod'

import { bandProcedure, router } from './trpc'

/** The checklist every new event starts with. */
const SUGGESTED_EVENT_TODOS = [
  'Pick artists',
  'Pick songs',
  'Set the date, time and location',
  'Create a cover image',
  'Distribute flyers',
  'Post on social media',
  'Make the event public',
] as const

/** Keeps the checklist (and `addSuggested`'s insert) well inside D1's limits. */
const MAX_EVENT_TODOS = 50

const title = z.string().trim().min(1).max(200)

/** Appends the suggested to-dos to an event's checklist. */
export async function addSuggestedTodos(
  db: DB,
  args: { eventId: string; startAt: number },
): Promise<void> {
  const createdAt = new Date()
  await db.insert(schema.eventTodo).values(
    SUGGESTED_EVENT_TODOS.map((todoTitle, index) => ({
      id: crypto.randomUUID(),
      eventId: args.eventId,
      title: todoTitle,
      position: args.startAt + index,
      createdAt,
    })),
  )
}

/** Throws NOT_FOUND unless the event is the band's. */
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

/** The to-do, if it's on one of the band's events. */
async function findTodo(
  db: DB,
  args: { id: string; bandId: string },
): Promise<{ id: string }> {
  const [row] = await db
    .select({ id: schema.eventTodo.id })
    .from(schema.eventTodo)
    .innerJoin(schema.event, eq(schema.eventTodo.eventId, schema.event.id))
    .where(
      and(
        eq(schema.eventTodo.id, args.id),
        eq(schema.event.bandId, args.bandId),
      ),
    )
    .limit(1)
  if (!row) throw new TRPCError({ code: 'NOT_FOUND' })
  return row
}

async function countTodos(
  db: DB,
  args: { eventId: string },
): Promise<{ count: number; nextPosition: number }> {
  const [row] = await db
    .select({
      count: sql<number>`count(*)`,
      nextPosition: sql<number>`coalesce(max(${schema.eventTodo.position}) + 1, 0)`,
    })
    .from(schema.eventTodo)
    .where(eq(schema.eventTodo.eventId, args.eventId))
  return row
}

/** An event's internal checklist; only band members see it. */
export const eventTodosRouter = router({
  list: bandProcedure
    .input(z.object({ eventId: z.string() }))
    .query(async ({ ctx, input }) => {
      await assertOwnsEvent(ctx.db, {
        eventId: input.eventId,
        bandId: ctx.band.id,
      })
      return await ctx.db
        .select({
          id: schema.eventTodo.id,
          title: schema.eventTodo.title,
          isDone: schema.eventTodo.isDone,
        })
        .from(schema.eventTodo)
        .where(eq(schema.eventTodo.eventId, input.eventId))
        .orderBy(asc(schema.eventTodo.position))
    }),

  /** Adds a to-do at the end of the list. */
  add: bandProcedure
    .input(z.object({ eventId: z.string(), title }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnsEvent(ctx.db, {
        eventId: input.eventId,
        bandId: ctx.band.id,
      })
      const { count, nextPosition } = await countTodos(ctx.db, input)
      if (count >= MAX_EVENT_TODOS) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `An event holds up to ${MAX_EVENT_TODOS} to-dos.`,
        })
      }
      const id = crypto.randomUUID()
      await ctx.db.insert(schema.eventTodo).values({
        id,
        eventId: input.eventId,
        title: input.title,
        position: nextPosition,
        createdAt: new Date(),
      })
      return { id }
    }),

  /** Appends the suggested checklist, e.g. after clearing it. */
  addSuggested: bandProcedure
    .input(z.object({ eventId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await assertOwnsEvent(ctx.db, {
        eventId: input.eventId,
        bandId: ctx.band.id,
      })
      const { count, nextPosition } = await countTodos(ctx.db, input)
      if (count + SUGGESTED_EVENT_TODOS.length > MAX_EVENT_TODOS) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `An event holds up to ${MAX_EVENT_TODOS} to-dos.`,
        })
      }
      await addSuggestedTodos(ctx.db, {
        eventId: input.eventId,
        startAt: nextPosition,
      })
      return { ok: true }
    }),

  /** Ticks or unticks a to-do, or renames it. */
  update: bandProcedure
    .input(
      z.object({
        id: z.string(),
        title: title.optional(),
        isDone: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...fields } = input
      await findTodo(ctx.db, { id, bandId: ctx.band.id })
      if (Object.keys(fields).length > 0) {
        await ctx.db
          .update(schema.eventTodo)
          .set(fields)
          .where(eq(schema.eventTodo.id, id))
      }
      return { ok: true }
    }),

  delete: bandProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await findTodo(ctx.db, { id: input.id, bandId: ctx.band.id })
      await ctx.db
        .delete(schema.eventTodo)
        .where(eq(schema.eventTodo.id, input.id))
      return { ok: true }
    }),
})
