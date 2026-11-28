// Server-side error reporting without bundling Sentry into Next's server
// code. The Sentry SDK lives once, in the Worker entry (`worker.ts`), which
// registers its `captureException` here on `globalThis`; Next's server code
// (a separate bundle in the same isolate) calls `reportError`. Importing a
// Sentry SDK from server code instead would add a ~1.5 MB copy per bundler
// layer, each evaluated on a cold request — see docs/cold-request-performance.md.

type ErrorReporter = (args: {
  error: unknown
  tags?: Record<string, string>
}) => void

declare global {
  var appErrorReporter: ErrorReporter | undefined
}

/** Called once by the Worker entry. */
export function setErrorReporter(reporter: ErrorReporter): void {
  globalThis.appErrorReporter = reporter
}

/** A no-op where no reporter is registered (`next dev`, tests). */
export function reportError(args: {
  error: unknown
  tags?: Record<string, string>
}): void {
  globalThis.appErrorReporter?.(args)
}
