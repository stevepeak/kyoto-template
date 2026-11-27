'use client'

import { Music } from 'lucide-react'
import { type FormEvent, type ReactElement, useState } from 'react'
import { toast } from 'sonner'

import { BandHandleField } from '@/components/band/band-handle-field'
import { useBand } from '@/components/band/use-band'
import { type FullBand, useFullBand } from '@/components/band/use-full-band'
import { LoadingState } from '@/components/states'
import { authClient } from '@/lib/auth-client'
import { bandOrigin } from '@/lib/band-host'
import { trpc } from '@/lib/trpc'

import { SectionCard } from './section-card'
import { inputClass, labelClass, primaryButtonClass } from './styles'

/** The band's name and handle — its public subdomain. */
export function BandSection(): ReactElement {
  const { band, reload } = useFullBand()
  return (
    <SectionCard
      title="Band"
      description="Its handle is the address of its public page."
      icon={Music}
    >
      {band ? (
        <BandForm key={band.slug} band={band} reload={reload} />
      ) : (
        <LoadingState variant="block" />
      )}
    </SectionCard>
  )
}

type BandFormProps = {
  readonly band: FullBand
  readonly reload: () => Promise<void>
}

function BandForm({ band, reload }: BandFormProps): ReactElement {
  const role = useBand()?.role
  const canEdit = role === 'owner' || role === 'admin'
  const utils = trpc.useUtils()
  const [name, setName] = useState(band.name)
  const [handle, setHandle] = useState(band.slug)
  const [isHandleFree, setIsHandleFree] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const isDirty = name.trim() !== band.name || handle !== band.slug
  const site = bandOrigin({ handle: band.slug, appUrl: window.location.origin })

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault()
    if (
      handle !== band.slug &&
      !window.confirm(
        `Move your public page to ${handle}? Links to ${band.slug} will stop working.`,
      )
    ) {
      return
    }
    setIsSaving(true)
    const { error } = await authClient.organization.update({
      organizationId: band.id,
      data: { name: name.trim(), slug: handle },
    })
    setIsSaving(false)
    if (error) {
      toast.error(error.message || 'Could not save the band')
      return
    }
    toast.success('Band saved')
    await Promise.all([reload(), utils.me.whoami.invalidate()])
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <p className="text-sm">
        Public page:{' '}
        <a
          href={site}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary hover:text-primary-hover"
        >
          {site.replace(/^https?:\/\//, '')}
        </a>
      </p>
      <div>
        <label htmlFor="band-name" className={labelClass}>
          Name
        </label>
        <input
          id="band-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={100}
          disabled={!canEdit}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="band-handle" className={labelClass}>
          Handle
        </label>
        {canEdit ? (
          <BandHandleField
            value={handle}
            onChange={setHandle}
            onAvailability={setIsHandleFree}
            current={band.slug}
            inputClassName={inputClass}
          />
        ) : (
          <input
            id="band-handle"
            value={band.slug}
            disabled
            className={inputClass}
          />
        )}
      </div>
      {canEdit ? (
        <button
          type="submit"
          disabled={!isDirty || !name.trim() || !isHandleFree || isSaving}
          className={`${primaryButtonClass} self-start`}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </button>
      ) : (
        <p className="text-sm text-muted-foreground">
          Only the band&apos;s owner and admins can change these.
        </p>
      )}
    </form>
  )
}
