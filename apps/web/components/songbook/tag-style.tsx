'use client'

import type { TagColor, TagIcon } from '@app/db'
import {
  Baby,
  Bell,
  Bird,
  Drum,
  Feather,
  Flame,
  Flower2,
  Guitar,
  Heart,
  Infinity as InfinityIcon,
  Leaf,
  type LucideIcon,
  Mic,
  Moon,
  Mountain,
  Music,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Tag,
  Users,
  Waves,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'

import { trpc } from '@/lib/trpc'

// Written out in full so Tailwind sees every class.
export const TAG_COLOR_CLASSES = {
  gray: {
    pill: 'border-gray-500/30 bg-gray-500/10 text-gray-700 dark:text-gray-300',
    swatch: 'bg-gray-500',
  },
  red: {
    pill: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
    swatch: 'bg-red-500',
  },
  orange: {
    pill: 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300',
    swatch: 'bg-orange-500',
  },
  amber: {
    pill: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    swatch: 'bg-amber-500',
  },
  green: {
    pill: 'border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-300',
    swatch: 'bg-green-500',
  },
  teal: {
    pill: 'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
    swatch: 'bg-teal-500',
  },
  blue: {
    pill: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    swatch: 'bg-blue-500',
  },
  indigo: {
    pill: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
    swatch: 'bg-indigo-500',
  },
  purple: {
    pill: 'border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300',
    swatch: 'bg-purple-500',
  },
  pink: {
    pill: 'border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300',
    swatch: 'bg-pink-500',
  },
} satisfies Record<TagColor, { pill: string; swatch: string }>

export const TAG_ICON_COMPONENTS = {
  tag: Tag,
  music: Music,
  heart: Heart,
  star: Star,
  sun: Sun,
  moon: Moon,
  sunrise: Sunrise,
  sunset: Sunset,
  flame: Flame,
  leaf: Leaf,
  flower: Flower2,
  mountain: Mountain,
  waves: Waves,
  bird: Bird,
  feather: Feather,
  sparkles: Sparkles,
  drum: Drum,
  guitar: Guitar,
  mic: Mic,
  bell: Bell,
  users: Users,
  baby: Baby,
  infinity: InfinityIcon,
  zap: Zap,
} satisfies Record<TagIcon, LucideIcon>

export interface TagLook {
  color: TagColor
  icon: TagIcon
}

const DEFAULT_LOOK: TagLook = { color: 'gray', icon: 'tag' }

/** Looks up a tag's colour and icon by name; unsaved tags get the default. */
export function useTagLooks(): (name: string) => TagLook {
  const tags = trpc.tags.list.useQuery()
  const looks = new Map(
    (tags.data ?? []).map((t) => [t.name.toLowerCase(), t] as const),
  )
  return (name) => looks.get(name.toLowerCase()) ?? DEFAULT_LOOK
}

interface TagPillProps {
  name: string
  look: TagLook
}

/** A tag's icon and name as a coloured pill. */
export function TagPill(props: TagPillProps): ReactNode {
  const Icon = TAG_ICON_COMPONENTS[props.look.icon]
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${TAG_COLOR_CLASSES[props.look.color].pill}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {props.name}
    </span>
  )
}

interface TagIconBadgeProps {
  look: TagLook
}

/** Just the tag's icon, in its colour — for lists that show the name. */
export function TagIconBadge({ look }: TagIconBadgeProps): ReactNode {
  const Icon = TAG_ICON_COMPONENTS[look.icon]
  return (
    <span
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${TAG_COLOR_CLASSES[look.color].pill}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
    </span>
  )
}
