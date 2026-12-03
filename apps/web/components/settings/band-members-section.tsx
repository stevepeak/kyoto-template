'use client'

import { Users } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { useBand } from '@/components/band/use-band'
import { useFullBand } from '@/components/band/use-full-band'
import { LoadingState } from '@/components/states'
import { authClient } from '@/lib/auth-client'

import { SectionCard } from './section-card'
import { inputClass, primaryButtonClass, secondaryButtonClass } from './styles'

type InviteRole = 'admin' | 'member'

/** Who's in the band, and inviting more. Owners and admins manage it. */
export function BandMembersSection(): ReactElement {
  const me = useBand()
  const { data: session } = authClient.useSession()
  const { band, reload } = useFullBand()
  const canManage = me?.role === 'owner' || me?.role === 'admin'
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<InviteRole>('member')
  const [isInviting, setIsInviting] = useState(false)

  async function invite(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (!band) return
    setIsInviting(true)
    const { error } = await authClient.organization.inviteMember({
      organizationId: band.id,
      email,
      role,
    })
    setIsInviting(false)
    if (error) {
      toast.error(error.message || 'Could not send the invite')
      return
    }
    toast.success(`Invite sent to ${email}`)
    setEmail('')
    await reload()
  }

  /** Runs a member/invite change, then refreshes the list. */
  async function change(
    run: () => Promise<{ error: { message?: string } | null }>,
  ): Promise<void> {
    const { error } = await run()
    if (error) toast.error(error.message || 'Something went wrong')
    await reload()
  }

  const pending =
    band?.invitations.filter((invite) => invite.status === 'pending') ?? []

  return (
    <SectionCard
      title="Members"
      description="Everyone here can edit the band's songs, events, artists and fans."
      icon={Users}
    >
      {!band ? (
        <LoadingState variant="block" />
      ) : (
        <div className="flex flex-col gap-5">
          <ul className="divide-y divide-gray-200 rounded-md border border-gray-200">
            {band.members.map((member) => {
              const isMe = member.userId === session?.user.id
              const isOwner = member.role === 'owner'
              return (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-gray-900">
                      {member.user.name || member.user.email}
                      {isMe ? ' (you)' : ''}
                    </span>
                    <span className="block truncate text-gray-500">
                      {member.user.email}
                    </span>
                  </span>
                  {canManage && !isOwner && !isMe ? (
                    <>
                      <select
                        value={member.role}
                        aria-label={`Role for ${member.user.email}`}
                        onChange={(e) =>
                          change(() =>
                            authClient.organization.updateMemberRole({
                              organizationId: band.id,
                              memberId: member.id,
                              role:
                                e.target.value === 'admin' ? 'admin' : 'member',
                            }),
                          )
                        }
                        className="rounded-md border border-gray-300 px-2 py-1 text-sm"
                      >
                        <option value="member">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Remove ${member.user.email} from ${band.name}?`,
                            )
                          ) {
                            void change(() =>
                              authClient.organization.removeMember({
                                organizationId: band.id,
                                memberIdOrEmail: member.id,
                              }),
                            )
                          }
                        }}
                        className={secondaryButtonClass}
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <span className="text-gray-500 capitalize">
                      {member.role}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>

          {pending.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium text-gray-700">
                Invited, not joined yet
              </h3>
              <ul className="divide-y divide-gray-200 rounded-md border border-gray-200">
                {pending.map((invitation) => (
                  <li
                    key={invitation.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {invitation.email}
                    </span>
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() =>
                          change(() =>
                            authClient.organization.cancelInvitation({
                              invitationId: invitation.id,
                            }),
                          )
                        }
                        className={secondaryButtonClass}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {canManage ? (
            <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="bandmate@example.com"
                aria-label="Email to invite"
                className={inputClass}
              />
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value === 'admin' ? 'admin' : 'member')
                }
                aria-label="Role"
                className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={!email.trim() || isInviting}
                className={primaryButtonClass}
              >
                {isInviting ? 'Sending…' : 'Invite'}
              </button>
            </form>
          ) : null}
        </div>
      )}
    </SectionCard>
  )
}
