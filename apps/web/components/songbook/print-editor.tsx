'use client'

import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
} from '@tiptap/extension-text-style'
import { Markdown } from '@tiptap/markdown'
import { EditorContent, type JSONContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { type ReactElement, useEffect, useRef } from 'react'

import { useKitFontOptions } from '@/components/brand/use-kit-font-options'
import { FormatMenu } from '@/components/markdown/format-menu'
import { TextStyleMarkdown } from '@/components/markdown/text-style-markdown'

import type { ParseMarkdown } from './print-doc'
import { PRINT_NODES } from './print-nodes'

const EXTENSIONS = [
  StarterKit,
  TextStyleMarkdown,
  Color,
  BackgroundColor,
  FontSize,
  FontFamily,
  // Only to turn Markdown (a song's "about") into blocks.
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
  ...PRINT_NODES,
]

/** Each block `role` (see `PrintRole`), as `PrintedSong` used to print it. */
const ROLE_CLASS = [
  '[&_[data-print-header]_h1]:m-0 [&_[data-print-header]_h1]:text-3xl [&_[data-print-header]_h1]:font-bold [&_[data-print-header]_h1]:tracking-tight',
  '[&_[data-print-header]_h2]:m-0 [&_[data-print-header]_h2]:text-xl [&_[data-print-header]_h2]:font-bold [&_[data-print-header]_h2]:tracking-tight',
  '[&_[data-role=muted]]:my-0 [&_[data-role=muted]]:text-[#555]',
  '[&_[data-role=signature]]:mt-1 [&_[data-role=signature]]:mb-0 [&_[data-role=signature]]:font-mono [&_[data-role=signature]]:text-xs',
  '[&_[data-role=chordList]]:my-0 [&_[data-role=chordList]]:font-mono [&_[data-role=chordList]]:text-sm [&_[data-role=chordList]]:leading-relaxed [&_[data-role=chordList]]:whitespace-pre [&_[data-role=chordList]:not(:has(+[data-role=chordList]))]:mb-4',
  '[&_[data-role=lyric]]:my-0 [&_[data-role=lyric]]:py-px [&_[data-role=lyric]]:font-mono [&_[data-role=lyric]]:text-[15px] [&_[data-role=lyric]]:leading-snug [&_[data-role=lyric]]:whitespace-pre',
  '[&_[data-role=aside]]:my-0 [&_[data-role=aside]]:text-[13px] [&_[data-role=aside]]:leading-snug [&_[data-role=aside]]:text-[#555] [&_[data-role=aside]]:italic',
  '[&_[data-role=section]]:mt-4 [&_[data-role=section]]:mb-1 [&_[data-role=section]]:text-[11px] [&_[data-role=section]]:font-semibold [&_[data-role=section]]:tracking-widest [&_[data-role=section]]:uppercase',
  '[&_[data-role=blank]]:my-0 [&_[data-role=blank]]:h-3',
  '[&_[data-repeat]]:border-l-2 [&_[data-repeat]]:border-[#bbb] [&_[data-repeat]]:pl-2',
].join(' ')

/** The sizes offered over selected text; the lyrics print at 15px. */
const FONT_SIZES = [
  { name: 'Extra small', value: '10px' },
  { name: 'Small', value: '12px' },
  { name: 'Medium', value: '15px' },
  { name: 'Large', value: '18px' },
  { name: 'Extra large', value: '24px' },
] as const

const PAPER_CLASS = `prose prose-sm max-w-none text-[#111] [print-color-adjust:exact] [&_.ProseMirror]:outline-none [&_.ProseMirror>:first-child]:mt-0 [&_.ProseMirror-selectednode]:rounded-sm [&_.ProseMirror-selectednode]:outline-2 [&_.ProseMirror-selectednode]:outline-[#60a5fa] print:[&_.ProseMirror-selectednode]:outline-none ${ROLE_CLASS}`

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
  /** The document, from the print's settings. */
  build: (args: {
    parseMarkdown: ParseMarkdown
    widthCh: number
  }) => JSONContent[]
  /** Changes whenever `build` would build something else, e.g. the settings
   * as JSON. While read-only, a change rebuilds the page. */
  buildKey: string
  /** Read-only, the page follows the settings. Editable, it's left as it
   * is to the person, and no longer rebuilds. */
  isEditable: boolean
  /** The width of a column of text, to pack joined lines into. */
  widthPx: number
  /** Extra classes on the page. */
  className?: string
}

/**
 * The print as a page. Read-only it shows the settings as they'll print;
 * editable, select text to bold or colour it, or type to change it. Edits
 * live only until the page is left.
 * TODO: save edits with the song or event, if they should come back.
 */
export function PrintEditor({
  build,
  buildKey,
  isEditable,
  widthPx,
  className,
}: PrintEditorProps): ReactElement {
  const fontFamilies = useKitFontOptions()
  const buildRef = useRef(build)
  buildRef.current = build
  const widthRef = useRef(widthPx)
  widthRef.current = widthPx

  const editor = useEditor({
    // Next.js renders this on the server first; wait for the browser.
    immediatelyRender: false,
    editable: false,
    extensions: EXTENSIONS,
    editorProps: {
      attributes: { 'aria-label': 'Printed page' },
    },
  })

  useEffect(() => {
    if (!editor || isEditable) return
    const content = buildRef.current({
      parseMarkdown: (markdown) => {
        return editor.storage.markdown.manager.parse(markdown).content ?? []
      },
      widthCh: charsIn(widthRef.current),
    })
    editor.commands.setContent({ type: 'doc', content })
  }, [editor, buildKey, isEditable])

  useEffect(() => {
    editor?.setEditable(isEditable)
  }, [editor, isEditable])

  return (
    <>
      <EditorContent
        editor={editor}
        className={`${PAPER_CLASS} ${className ?? ''}`}
      />
      {editor && isEditable ? (
        <FormatMenu
          editor={editor}
          fontSizes={FONT_SIZES}
          fontFamilies={fontFamilies}
        />
      ) : null}
    </>
  )
}
