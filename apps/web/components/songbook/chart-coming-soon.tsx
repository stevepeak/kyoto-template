import { Music } from 'lucide-react'

import { EmptyState } from '@/components/states'

/** Stands in for a song's lyrics and chords until their editor exists. */
export function ChartComingSoon() {
  return (
    <EmptyState
      icon={Music}
      title="Lyrics and chords — coming soon"
      description="A purpose-built editor for writing lyrics and placing chords is on the way."
    />
  )
}
