'use client'

import { Check } from 'lucide-react'
import type { ReactNode } from 'react'

interface ToggleSwitchProps {
  label: ReactNode
  isOn: boolean
  isDisabled?: boolean
  /** Indented, as a sub-option of the switch above. */
  isNested?: boolean
  onChange: (isOn: boolean) => void
}

/** A labelled on/off switch: the knob slides across and shows a tick when on. */
export function ToggleSwitch({
  label,
  isOn,
  isDisabled = false,
  isNested = false,
  onChange,
}: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      disabled={isDisabled}
      onClick={() => onChange(!isOn)}
      className={`group flex w-full items-center justify-between gap-3 rounded-md py-1.5 pr-2 ${isNested ? 'pl-6' : 'pl-2'} text-left text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
    >
      <span className={isOn ? 'text-foreground' : 'text-muted-foreground'}>
        {label}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          isOn ? 'bg-primary' : 'bg-muted-foreground/25'
        }`}
      >
        <span
          className={`inline-flex h-4 w-4 items-center justify-center rounded-full bg-background shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-90 ${
            isOn ? 'translate-x-[18px]' : 'translate-x-0.5'
          }`}
        >
          <Check
            className={`h-2.5 w-2.5 text-primary transition-opacity duration-200 ${
              isOn ? 'opacity-100' : 'opacity-0'
            }`}
            strokeWidth={3.5}
          />
        </span>
      </span>
    </button>
  )
}
