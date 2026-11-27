/**
 * Transactional email — templates and rendering ONLY.
 *
 * Nothing here sends. Delivery is the Cloudflare `send_email` binding, typed by
 * `@cloudflare/workers-types` — types that clash with the DOM lib these React
 * templates need. Keeping the two apart lets each half typecheck properly: this
 * package renders, `apps/web/lib/email.ts` sends what it produced.
 */
export {
  EMAIL_PREVIEWS,
  type EmailPreview,
  type EmailPreviewVariant,
  findEmailPreviewVariant,
} from './previews'
export {
  renderBandInviteEmail,
  type RenderedEmail,
  renderPasskeyAddedEmail,
  renderPasswordResetEmail,
  renderVerifyEmail,
  renderWelcomeEmail,
} from './render'
export { type BandInviteEmailProps } from './templates/band-invite'
export { type PasskeyAddedEmailProps } from './templates/passkey-added'
export { type PasswordResetEmailProps } from './templates/password-reset'
export { type VerifyEmailProps } from './templates/verify-email'
export { type WelcomeEmailProps } from './templates/welcome'
