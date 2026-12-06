'use client'

import { BackgroundColor, Color } from '@tiptap/extension-text-style'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useRef } from 'react'

import { FormatMenu } from './format-menu'
import { TextStyleMarkdown } from './text-style-markdown'

const EXTENSIONS = [
  StarterKit,
  // Text colour and highlight, set from the selection's format menu.
  TextStyleMarkdown,
  Color,
  BackgroundColor,
  // A single newline is a line break, so line-by-line text keeps its shape.
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
]

const PLACEHOLDER_CLASS =
  '[&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)] [&_.ProseMirror>:first-child]:mt-0 [&_.ProseMirror>:last-child]:mb-0'

const EDITABLE_CLASS = {
  box: `${PLACEHOLDER_CLASS} rounded-md border border-input bg-card px-3 py-1.5 focus-within:border-ring [&_.ProseMirror]:min-h-28`,
  // Borderless, one line tall until it has more, shaded on hover and focus.
  inline: `${PLACEHOLDER_CLASS} -mx-1.5 rounded-md px-1.5 py-0.5 [&_.ProseMirror]:text-muted-foreground hover:bg-muted/60 focus-within:bg-muted focus-within:[&_.ProseMirror]:text-foreground [&_p]:my-0`,
} as const

interface MarkdownEditorProps {
  /** Markdown. Read once on mount — remount (`key`) to replace it. */
  value: string
  /** Receives the Markdown after each edit. Omit with `readOnly`. */
  onChange?: (markdown: string) => void
  /** Renders the Markdown as formatted text, with no box and no editing. */
  readOnly?: boolean
  /** Names the text box for screen readers. */
  label?: string
  /** Extra classes on the typography root, e.g. `dark:prose-invert`. */
  className?: string
  /** Puts the cursor at the end of the text once the editor mounts. */
  autoFocus?: boolean
  /** Called when the editor loses focus. */
  onBlur?: (args: { isEmpty: boolean }) => void
  /** Hint shown while the editor is empty. Read once on mount. */
  placeholder?: string
  /** `box` (default) is a bordered field; `inline` is a borderless one-liner
   * that grows, e.g. a note under a list item. */
  variant?: keyof typeof EDITABLE_CLASS
  /** Makes it a one-paragraph field: Enter (with or without Shift) calls
   * this instead of breaking the line. */
  onEnter?: () => void
}

/**
 * Rich text that is stored as Markdown: type `**bold**`, `# Heading`, `- item`
 * or use the usual shortcuts (⌘B, ⌘I, ⌘U); select text for colour and
 * highlight. Also the app's Markdown renderer (`readOnly`).
 */
export function MarkdownEditor({
  value,
  onChange,
  readOnly = false,
  label,
  className = 'dark:prose-invert',
  autoFocus = false,
  onBlur,
  placeholder,
  variant = 'box',
  onEnter,
}: MarkdownEditorProps) {
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onBlurRef = useRef(onBlur)
  onBlurRef.current = onBlur
  const onEnterRef = useRef(onEnter)
  onEnterRef.current = onEnter

  const editor = useEditor({
    // Next.js renders this on the server first; wait for the browser.
    immediatelyRender: false,
    editable: !readOnly,
    extensions: placeholder
      ? [...EXTENSIONS, Placeholder.configure({ placeholder })]
      : EXTENSIONS,
    content: value,
    contentType: 'markdown',
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: 'outline-none',
        ...(label ? { 'aria-label': label } : {}),
      },
      handleKeyDown: (_view, event) => {
        if (event.key !== 'Enter' || !onEnterRef.current) return false
        event.preventDefault()
        onEnterRef.current()
        return true
      },
    },
    onUpdate: ({ editor: current }) => {
      onChangeRef.current?.(current.isEmpty ? '' : current.getMarkdown())
    },
    onBlur: ({ editor: current }) => {
      onBlurRef.current?.({ isEmpty: current.isEmpty })
    },
  })

  return (
    <>
      <EditorContent
        editor={editor}
        // Tiptap wraps each list item in a <p>; drop its prose margins so
        // bullets sit as tight as a plain Markdown list.
        className={`prose prose-sm max-w-none [print-color-adjust:exact] [&_li]:my-0.5 [&_li>p]:my-0 ${readOnly ? '' : EDITABLE_CLASS[variant]} ${className}`}
      />
      {editor && !readOnly ? <FormatMenu editor={editor} /> : null}
    </>
  )
}
