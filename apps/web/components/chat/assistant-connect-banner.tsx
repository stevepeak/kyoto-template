'use client'

import { useMutation, useQuery } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'

const ENDPOINT = '/api/assistant/connection'

const stateSchema = z.object({
  state: z.enum(['unavailable', 'disconnected', 'connected']),
})
const startSchema = z.object({ authorizationUrl: z.string().url() })

/** Query params the connector callback appends to the page it returns to. */
const RETURN_PARAMS = ['connected', 'connector_error'] as const

/**
 * Asks the signed-in user to let the assistant act as them. Until they do, the
 * assistant can chat but can't read or change their songbook. Connecting
 * is an OAuth consent to the app's own MCP; it's listed (and revocable) under
 * Settings → MCP like any other client.
 */
export function AssistantConnectBanner() {
  const connection = useQuery({
    queryKey: ['assistant-connection'],
    queryFn: async () => {
      const res = await fetch(ENDPOINT)
      return stateSchema.parse(await res.json())
    },
    refetchOnWindowFocus: false,
  })

  const connect = useMutation({
    mutationFn: async () => {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ returnTo: window.location.pathname }),
      })
      if (!res.ok) throw new Error('Could not start connecting')
      return startSchema.parse(await res.json())
    },
    onSuccess: ({ authorizationUrl }) => {
      window.location.assign(authorizationUrl)
    },
    onError: () => toast.error('Could not connect the assistant — try again.'),
  })

  // Back from the consent screen: say how it went, then tidy the URL.
  useEffect(() => {
    const url = new URL(window.location.href)
    const error = url.searchParams.get('connector_error')
    if (error) toast.error(`The assistant wasn't connected: ${error}`)
    if (!RETURN_PARAMS.some((p) => url.searchParams.has(p))) return
    for (const p of RETURN_PARAMS) url.searchParams.delete(p)
    window.history.replaceState(null, '', url)
  }, [])

  if (connection.data?.state !== 'disconnected') return null

  return (
    <div className="flex items-start gap-3 border-b border-border bg-muted px-4 py-3">
      <Sparkles
        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-xs text-muted-foreground">
          Let the assistant read and edit your songs, as you, so you can ask it
          to change the page you’re on.
        </p>
        <button
          type="button"
          onClick={() => connect.mutate()}
          disabled={connect.isPending || connect.isSuccess}
          className="self-start rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
        >
          {connect.isPending || connect.isSuccess
            ? 'Connecting…'
            : 'Connect the assistant'}
        </button>
      </div>
    </div>
  )
}
