'use client'

import type { TagColor, TagIcon } from '@app/db'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import {
  TAG_COLOR_CLASSES,
  TAG_ICON_COMPONENTS,
  type TagLook,
} from './tag-style'

const COLORS = Object.keys(TAG_COLOR_CLASSES) as TagColor[]
const ICONS = Object.keys(TAG_ICON_COMPONENTS) as TagIcon[]

interface TagLookPickerProps {
  name: string
  look: TagLook
  onChange: (look: Partial<TagLook>) => void
}

/** The tag's icon as a button (sits inside the tag's pill); clicking it
 * opens a popover to pick the tag's colour and icon. */
export function TagLookPicker({
  name,
  look,
  onChange,
}: TagLookPickerProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  const Icon = TAG_ICON_COMPONENTS[look.icon]

  useEffect(() => {
    if (!isOpen) return
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === 'Escape'
          : !ref.current?.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [isOpen])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Colour and icon for ${name}`}
        title="Change colour and icon"
        onClick={() => setIsOpen((open) => !open)}
        className="flex items-center justify-center rounded-full hover:opacity-70"
      >
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={`Colour and icon for ${name}`}
          className="absolute top-full left-0 z-20 mt-1 flex w-64 flex-col gap-3 rounded-md border bg-popover p-3 text-popover-foreground shadow-md"
        >
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                aria-pressed={look.color === color}
                onClick={() => onChange({ color })}
                className={`h-6 w-6 rounded-full ${TAG_COLOR_CLASSES[color].swatch} ${
                  look.color === color
                    ? 'ring-2 ring-foreground ring-offset-2 ring-offset-popover'
                    : 'hover:opacity-80'
                }`}
              />
            ))}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {ICONS.map((icon) => {
              const Option = TAG_ICON_COMPONENTS[icon]
              const isOn = look.icon === icon
              return (
                <button
                  key={icon}
                  type="button"
                  aria-label={icon}
                  aria-pressed={isOn}
                  onClick={() => onChange({ icon })}
                  className={`flex h-7 w-7 items-center justify-center rounded-md ${
                    isOn
                      ? TAG_COLOR_CLASSES[look.color].pill
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Option className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
