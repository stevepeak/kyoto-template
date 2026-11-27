import { apiKeyClient } from '@better-auth/api-key/client'
import { passkeyClient } from '@better-auth/passkey/client'
import { stripeClient } from '@better-auth/stripe/client'
import {
  adminClient,
  lastLoginMethodClient,
  organizationClient,
} from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient({
  plugins: [
    passkeyClient(),
    lastLoginMethodClient(),
    adminClient(),
    organizationClient(),
    apiKeyClient(),
    // Endpoints answer only when billing is configured on the server.
    stripeClient({ subscription: true }),
  ],
})
