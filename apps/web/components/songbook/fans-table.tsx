'use client'

import type { ReactElement } from 'react'

import { LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { FAN_TEXT_FIELDS } from './fan-fields'
import { FanRow } from './fan-row'
import { NewFanRow } from './new-fan-row'

/** A spreadsheet-style list of fans: edit cells in place, add rows below. */
export function FansTable(): ReactElement {
  const fans = trpc.fans.list.useQuery()

  if (fans.isLoading) return <LoadingState variant="block" />

  return (
    // Visible overflow from md up so the add-link menu isn't clipped.
    <div className="overflow-x-auto rounded-lg border border-border bg-card md:overflow-visible">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/50 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {FAN_TEXT_FIELDS.map((field) => (
              <th key={field.key} scope="col" className="px-4 py-3 font-medium">
                {field.label}
              </th>
            ))}
            <th scope="col" className="px-4 py-3 font-medium">
              Notes
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Links
            </th>
            <th scope="col" className="w-12 px-2 py-3">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {fans.data?.map((fan) => (
            <FanRow key={fan.id} fan={fan} />
          ))}
          <NewFanRow />
        </tbody>
      </table>
    </div>
  )
}
