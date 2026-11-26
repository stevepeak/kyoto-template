'use client'

import type { PrintGroup } from './print-song'
import { ToggleSwitch } from './toggle-switch'

interface PrintOptionsProps<Part extends string> {
  groups: PrintGroup<Part>[]
  isOn: (part: Part) => boolean
  isAvailable: (part: Part) => boolean
  onChange: (args: { part: Part; isOn: boolean }) => void
  /** Overrides a part's label, e.g. `Capo 2`; `null` keeps it. */
  labelFor?: (part: Part) => string | null
}

/** The on/off switches for each printable part, grouped. */
export function PrintOptions<Part extends string>({
  groups,
  isOn,
  isAvailable,
  onChange,
  labelFor,
}: PrintOptionsProps<Part>) {
  return (
    <>
      {groups.map((group) => (
        <fieldset key={group.label} className="-mx-2 flex flex-col">
          <legend className="mb-1 px-2 text-xs font-medium text-muted-foreground">
            {group.label}
          </legend>
          {group.parts.map((part) => (
            <ToggleSwitch
              key={part.id}
              label={labelFor?.(part.id) ?? part.label}
              isOn={isOn(part.id)}
              isDisabled={!isAvailable(part.id)}
              onChange={(isOn) => onChange({ part: part.id, isOn })}
            />
          ))}
        </fieldset>
      ))}
    </>
  )
}
