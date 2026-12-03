import type { Metadata } from 'next'

import { BandMembersSection } from '@/components/settings/band-members-section'
import { BandSection } from '@/components/settings/band-section'
import { BrandKitSection } from '@/components/settings/brand-kit-section'

export const metadata: Metadata = { title: 'Band' }

export default function BandSettingsPage() {
  return (
    <>
      <BandSection />
      <BandMembersSection />
      <BrandKitSection />
    </>
  )
}
