import { initTRPC, TRPCError } from '@trpc/server'

import { resolveBand } from './band'
import type { Context } from './context'

/**
 * Initialization of tRPC backend
 * Should be done only once per backend!
 */
const t = initTRPC.context<Context>().create()

/**
 * Export reusable router and procedure helpers
 * that can be used throughout the router
 */
export const router = t.router
export const publicProcedure = t.procedure

/** A procedure that requires a signed-in user; narrows `ctx.user`. */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' })
  }
  return next({ ctx: { ...ctx, user: ctx.user } })
})

/**
 * A procedure that works on the caller's band — every songbook read and write.
 * Narrows `ctx.band`; FORBIDDEN for a signed-in user with no band yet (they
 * finish onboarding first).
 */
export const bandProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  const band = await resolveBand({
    db: ctx.db,
    userId: ctx.user.id,
    preferredBandId: ctx.user.activeBandId,
  })
  if (!band) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Create a band first' })
  }
  return await next({ ctx: { ...ctx, band } })
})

export const createCallerFactory = t.createCallerFactory
