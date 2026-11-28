import type { Instrumentation } from 'next'

import { reportError } from './lib/report-error'

// Server Components, route handlers and the proxy report through this. Next
// catches their errors itself (and answers 500), so the Worker's Sentry
// wrapper never sees them thrown.
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  reportError({
    error,
    tags: {
      'next.route': context.routePath,
      'next.route_type': context.routeType,
      'http.method': request.method,
    },
  })
}
