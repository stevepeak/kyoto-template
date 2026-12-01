'use client'

import { Fragment, type ReactNode } from 'react'

import type { PrintGroup } from './print-song'
import { ToggleSwitch } from './toggle-switch'

interface PrintOptionsProps<Part extends string> {
  groups: PrintGroup<Part>[]
  isOn: (part: Part) => boolean
  isAvailable: (part: Part) => boolean
  onChange: (args: { part: Part; isOn: boolean }) => void
  /** Overrides a part's label, e.g. `Capo 2`; `null` keeps it. */
  labelFor?: (part: Part) => string | null
  /** A control under a part's switch, e.g. its own options. */
  extraFor?: (part: Part) => ReactNode
}

/** The on/off switches for each printable part as one list; group names
 * are only read out to screen readers. */
export function PrintOptions<Part extends string>({
  groups,
  isOn,
  isAvailable,
  onChange,
  labelFor,
  extraFor,
}: PrintOptionsProps<Part>) {
  return (
    <div className="-mx-2 flex flex-col">
      {groups.map((group) => (
        <fieldset
          key={group.label}
          aria-label={group.label}
          className="flex flex-col"
        >
          {group.parts.map((part) => (
            <Fragment key={part.id}>
              <ToggleSwitch
                label={labelFor?.(part.id) ?? part.label}
                isOn={isOn(part.id)}
                isDisabled={!isAvailable(part.id)}
                isNested={part.isNested}
                onChange={(isOn) => onChange({ part: part.id, isOn })}
              />
              {extraFor?.(part.id)}
            </Fragment>
          ))}
        </fieldset>
      ))}
    </div>
  )
}
