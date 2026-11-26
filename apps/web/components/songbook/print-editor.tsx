'use client'

import { BackgroundColor, Color } from '@tiptap/extension-text-style'
import { Markdown } from '@tiptap/markdown'
import {
  EditorContent,
  Extension,
  type JSONContent,
  useEditor,
} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { useRef } from 'react'

import { FormatMenu } from '@/components/markdown/format-menu'
import { TextStyleMarkdown } from '@/components/markdown/text-style-markdown'

import type { ParseMarkdown } from './print-doc'

/** A block attribute shown as an empty `data-*` attribute when set. */
function flag(name: string) {
  return {
    default: false,
    parseHTML: (element: HTMLElement) => element.hasAttribute(`data-${name}`),
    renderHTML: (attrs: Record<string, unknown>) => {
      return attrs[name] === true ? { [`data-${name}`]: '' } : {}
    },
  }
}

/** `mono`: monospace with its spaces kept, so chords stay over their
 * syllables. `wide`: spans every column. New lines keep them. */
const PrintBlocks = Extension.create({
  name: 'printBlocks',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'horizontalRule'],
        attributes: { mono: flag('mono'), wide: flag('wide') },
      },
    ]
  },
})

const EXTENSIONS = [
  StarterKit,
  TextStyleMarkdown,
  Color,
  BackgroundColor,
  // Only to turn a song's "about" Markdown into blocks.
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  PrintBlocks,
]

const PAPER_CLASS =
  'prose prose-sm max-w-none text-[#111] [print-color-adjust:exact] [&_.ProseMirror]:outline-none [&_.ProseMirror>:first-child]:mt-0 [&_[data-mono]]:my-0 [&_[data-mono]]:font-mono [&_[data-mono]]:text-[15px] [&_[data-mono]]:leading-snug [&_[data-mono]]:whitespace-pre [&_[data-wide]]:[column-span:all]'

/** How many monospace characters fit in `widthPx`, in the lyrics' font. */
function charsIn(widthPx: number): number {
  const probe = document.createElement('span')
  probe.className = 'font-mono text-[15px] invisible absolute whitespace-pre'
  probe.textContent = '0'.repeat(100)
  document.body.appendChild(probe)
  const chPx = probe.getBoundingClientRect().width / 100
  probe.remove()
  return chPx > 0 ? Math.floor(widthPx / chPx) : 80
}

interface PrintEditorProps {
  /** The document to start from. Called once on mount — remount (`key`)
   * to rebuild it. */
  build: (args: {
    parseMarkdown: ParseMarkdown
    widthCh: number
  }) => JSONContent[]
  /** The width of a column of text, to pack joined lines into. */
  widthPx: number
  /** Extra classes, e.g. for columns. */
  className?: string
}

/**
 * The print as an editable page: select text to bold or colour it, type to
 * change it. Edits live only until the page is left.
 * TODO: save edits with the song or event, if they should come back.
 */
export function PrintEditor({ build, widthPx, className }: PrintEditorProps) {
  const buildRef = useRef(build)
  buildRef.current = build

  const editor = useEditor({
    // Next.js renders this on the server first; wait for the browser.
    immediatelyRender: false,
    extensions: EXTENSIONS,
    onCreate: ({ editor: current }) => {
      const content = buildRef.current({
        parseMarkdown: (markdown) => {
          return current.storage.markdown.manager.parse(markdown).content ?? []
        },
        widthCh: charsIn(widthPx),
      })
      current.commands.setContent({ type: 'doc', content })
    },
    editorProps: {
      attributes: { 'aria-label': 'Printed page' },
    },
  })

  return (
    <>
      <EditorContent
        editor={editor}
        className={`${PAPER_CLASS} ${className ?? ''}`}
      />
      {editor ? <FormatMenu editor={editor} /> : null}
    </>
  )
}
