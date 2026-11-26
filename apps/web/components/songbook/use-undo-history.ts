import { useEffect, useState } from 'react'

/** How many steps back undo can go. */
const MAX_HISTORY = 100

/** Edits in the same group this close together undo as one step. */
const GROUP_MS = 1000

/**
 * Text fields keep their own undo unless they carry this attribute, which
 * hands Cmd+Z to the history (their text is part of it).
 */
export const UNDO_HISTORY_ATTR = 'data-undo-history'

/** An edit, as the history lists it and joins it to the steps before. */
export type ChangeOptions = {
  /** What the edit did, for the list of changes, e.g. `Moved chord G`. */
  label: string
  /** Edits with the same group in quick succession, like typing in one
   * field, undo together. */
  group?: string
  /** Folds into the last step whenever its group matches, however long ago,
   * e.g. every move of one drag. */
  merge?: boolean
}

/** A state the history can go back or forward to, with the edit between it
 * and the present. */
type Step<T> = { state: T; label: string }

type History<T> = {
  past: Step<T>[]
  present: T
  future: Step<T>[]
  /** The last edit's group and time, for folding typing into one step. */
  last: { group: string; at: number } | null
}

/** Plain data compares by value; it's small enough to stringify per edit. */
function isSame(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

/** Keeps its own undo: a text field not handed to the history. */
function hasOwnUndo(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.closest(`[${CSS.escape(UNDO_HISTORY_ATTR)}]`)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

/**
 * State with undo and redo on Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z and Ctrl+Y, for as
 * long as the component using it is mounted.
 */
export function useUndoHistory<T>(args: { initial: () => T }): {
  state: T
  change: (update: (current: T) => T, options: ChangeOptions) => void
  /** What each step undo would take back, oldest first. */
  changes: string[]
  /** Forgets every step, e.g. once the state is saved. */
  clear: () => void
} {
  const [history, setHistory] = useState<History<T>>(() => ({
    past: [],
    present: args.initial(),
    future: [],
    last: null,
  }))

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      if (event.isComposing || hasOwnUndo(event.target)) return
      const key = event.key.toLowerCase()
      const isUndo = key === 'z' && !event.shiftKey
      const isRedo = (key === 'z' && event.shiftKey) || key === 'y'
      if (!isUndo && !isRedo) return
      event.preventDefault()
      setHistory((h) => {
        if (isUndo) {
          const previous = h.past.at(-1)
          if (previous === undefined) return h
          return {
            past: h.past.slice(0, -1),
            present: previous.state,
            future: [{ state: h.present, label: previous.label }, ...h.future],
            last: null,
          }
        }
        const [next, ...future] = h.future
        if (next === undefined) return h
        return {
          past: [...h.past, { state: h.present, label: next.label }],
          present: next.state,
          future,
          last: null,
        }
      })
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const change = (update: (current: T) => T, options: ChangeOptions) => {
    const at = Date.now()
    const group = options.group ?? null
    setHistory((h) => {
      const present = update(h.present)
      // An edit that changes nothing, like Escape on a rename, isn't a step.
      if (isSame(present, h.present)) return h
      const last = { state: h.present, label: options.label }
      const isGrouped =
        group !== null &&
        h.last?.group === group &&
        (options.merge || at - h.last.at < GROUP_MS)
      const folded = isGrouped ? h.past.at(-1) : undefined
      const past = folded
        ? // The folded step goes back to before it began, under the newest
          // label; typed then deleted, it's dropped.
          isSame(present, folded.state)
          ? h.past.slice(0, -1)
          : [...h.past.slice(0, -1), { ...folded, label: options.label }]
        : [...h.past, last].slice(-MAX_HISTORY)
      const isDropped = past.length < h.past.length
      return {
        past,
        present,
        future: [],
        // A dropped step's group starts over, so it can't fold into the one
        // before it.
        last: group === null || isDropped ? null : { group, at },
      }
    })
  }

  const clear = () => {
    setHistory((h) => ({
      past: [],
      present: h.present,
      future: [],
      last: null,
    }))
  }

  return {
    state: history.present,
    change,
    changes: history.past.map((step) => step.label),
    clear,
  }
}
