'use client'

import { ChevronRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { isTyping } from './song-form'
import { useSongNeighbors } from './use-song-neighbors'

interface SongNavProps {
  songId: string
}

/**
 * Moves between songs: ⌘→ / ⌘← (Ctrl elsewhere) go to the next and previous
 * song, and hovering the pane's right edge shows a "next song" button.
 * Leaving the page saves any pending edits (see `SongForm`).
 */
export function SongNav({ songId }: SongNavProps) {
  const router = useRouter()
  const { prev, next } = useSongNeighbors({ songId })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey)
        return
      // In a text field ⌘←/→ moves the caret to the line's ends.
      if (isTyping(event.target)) return
      const to =
        event.key === 'ArrowRight'
          ? next
          : event.key === 'ArrowLeft'
            ? prev
            : null
      if (!to) return
      event.preventDefault()
      router.push(`/songs/${to.id}`)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [router, prev, next])

  if (!next) return null
  return (
    // A thin hover strip in the pane's right gutter, clear of its scrollbar,
    // the chat button below, and the content (chords at a row's end sit right
    // up to it). The button overhangs the content but only takes the pointer
    // while it's shown.
    <div className="group fixed top-1/4 right-4 bottom-1/4 z-20 flex w-4 items-center justify-end">
      <button
        type="button"
        onClick={() => router.push(`/songs/${next.id}`)}
        aria-label={`Next song: ${next.title}`}
        title={`Next: ${next.title} (⌘→)`}
        className="pointer-events-none inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground opacity-0 shadow-sm transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:pointer-events-auto focus-visible:opacity-100"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  )
}
