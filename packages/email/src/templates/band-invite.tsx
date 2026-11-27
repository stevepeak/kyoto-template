import { Section } from '@react-email/components'

import { PRODUCT_NAME } from '../brand'
import { EmailLayout } from '../components/email-layout'
import { ActionLink, Heading, Paragraph } from '../components/primitives'

// TODO: placeholder copy — review wording with the product owner.

export interface BandInviteEmailProps {
  /** Who sent the invite, as their display name. */
  inviterName: string
  bandName: string
  /** The invite page (`/invite/<id>`) — accepts once signed in as the invitee. */
  inviteUrl: string
  /** How long the invite stays open, in days. */
  expiresInDays: number
}

export function bandInviteSubject(args: {
  inviterName: string
  bandName: string
}): string {
  return `${args.inviterName} invited you to ${args.bandName} on ${PRODUCT_NAME}`
}

export default function BandInviteEmail({
  inviterName,
  bandName,
  inviteUrl,
  expiresInDays,
}: BandInviteEmailProps) {
  return (
    <EmailLayout preview={`Join ${bandName} on ${PRODUCT_NAME}.`}>
      <Heading>Join {bandName}</Heading>
      <Paragraph>
        {inviterName} invited you to {bandName} on {PRODUCT_NAME} — its songs,
        events, artists and fans.
      </Paragraph>
      <ActionLink href={inviteUrl} label="See the invite" />
      <Section style={{ marginTop: '24px' }}>
        <Paragraph>
          The invite expires in {expiresInDays} days. If you weren’t expecting
          it, you can ignore this email.
        </Paragraph>
      </Section>
    </EmailLayout>
  )
}

/** What `email dev` renders the template with. Ships in the bundle — sample data only. */
BandInviteEmail.PreviewProps = {
  inviterName: 'Ada',
  bandName: 'The Morning Circle',
  inviteUrl: 'https://app.example.com/invite/sample-invite',
  expiresInDays: 2,
} satisfies BandInviteEmailProps
