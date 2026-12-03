'use client'

import { ListChecks, Plus, X } from 'lucide-react'
import { type ReactElement, useState } from 'react'

import { EmptyState, LoadingState } from '@/components/states'
import { trpc } from '@/lib/trpc'

import { ProgressRing } from './progress-ring'

type EventTodosProps = {
  readonly eventId: string
}

const TITLE_MAX = 200

/**
 * The band's internal checklist for getting the event ready — never shown on
 * the public page. Starts with the suggested to-dos; add your own below.
 */
export function EventTodos({ eventId }: EventTodosProps): ReactElement {
  const todos = trpc.eventTodos.list.useQuery({ eventId })
  const { add, addSuggested, update, remove } = useTodoMutations({ eventId })
  const [draft, setDraft] = useState('')

  if (todos.isLoading) return <LoadingState variant="block" />
  const items = todos.data ?? []
  const done = items.filter((todo) => todo.isDone).length

  const submit = () => {
    const title = draft.trim()
    if (!title) return
    add.mutate({ eventId, title })
    setDraft('')
  }

  return (
    <section className="flex flex-col gap-3">
      {items.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No to-dos"
          description="Track what's left before the event. Only your band sees this."
          action={
            <button
              type="button"
              disabled={addSuggested.isPending}
              onClick={() => addSuggested.mutate({ eventId })}
              className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
            >
              Add the suggested list
            </button>
          }
        />
      ) : (
        <>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ProgressRing done={done} total={items.length} size={16} />
            {done} of {items.length} done
          </div>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {items.map((todo) => (
              <li
                key={todo.id}
                className="group flex items-center gap-3 px-4 py-2"
              >
                <input
                  type="checkbox"
                  checked={todo.isDone}
                  onChange={(e) => {
                    update.mutate({ id: todo.id, isDone: e.target.checked })
                  }}
                  aria-label={todo.title}
                  className="h-4 w-4 shrink-0 accent-primary"
                />
                <input
                  // Remounts with the saved title if a rename is undone.
                  key={todo.title}
                  defaultValue={todo.title}
                  maxLength={TITLE_MAX}
                  aria-label="To-do"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      e.currentTarget.blur()
                    }
                  }}
                  onBlur={(e) => {
                    const title = e.target.value.trim()
                    if (!title) {
                      e.target.value = todo.title
                      return
                    }
                    if (title !== todo.title) {
                      update.mutate({ id: todo.id, title })
                    }
                  }}
                  className={`min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 outline-none hover:bg-muted/60 focus:bg-muted ${
                    todo.isDone
                      ? 'text-muted-foreground line-through'
                      : 'text-foreground'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => remove.mutate({ id: todo.id })}
                  aria-label={`Remove ${todo.title}`}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {/* Not a <form>: the event editor already is one. */}
      <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-1.5">
        <Plus
          className="h-4 w-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
          maxLength={TITLE_MAX}
          placeholder="Add a to-do"
          aria-label="New to-do"
          className="min-w-0 flex-1 bg-transparent px-1.5 py-0.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
        {draft.trim() ? (
          <button
            type="button"
            onClick={submit}
            className="text-sm font-medium text-primary hover:text-primary-hover"
          >
            Add
          </button>
        ) : null}
      </div>
    </section>
  )
}

/** The checklist's mutations; ticks and removals show before they save. */
function useTodoMutations(args: { eventId: string }) {
  const utils = trpc.useUtils()
  const key = { eventId: args.eventId }
  const refresh = () => {
    return Promise.all([
      utils.eventTodos.list.invalidate(key),
      utils.events.list.invalidate(),
    ])
  }
  const optimistic = {
    onError: () => {
      void refresh()
    },
    onSettled: refresh,
  }

  return {
    add: trpc.eventTodos.add.useMutation({ onSettled: refresh }),
    addSuggested: trpc.eventTodos.addSuggested.useMutation({
      onSettled: refresh,
    }),
    update: trpc.eventTodos.update.useMutation({
      ...optimistic,
      onMutate: async ({ id, ...patch }) => {
        await utils.eventTodos.list.cancel(key)
        utils.eventTodos.list.setData(key, (todos) => {
          return todos?.map((todo) => {
            return todo.id === id
              ? {
                  ...todo,
                  title: patch.title ?? todo.title,
                  isDone: patch.isDone ?? todo.isDone,
                }
              : todo
          })
        })
      },
    }),
    remove: trpc.eventTodos.delete.useMutation({
      ...optimistic,
      onMutate: async ({ id }) => {
        await utils.eventTodos.list.cancel(key)
        utils.eventTodos.list.setData(key, (todos) => {
          return todos?.filter((todo) => todo.id !== id)
        })
      },
    }),
  }
}
