'use client'

import { type Editor, useEditorState } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { Bold, Italic, Strikethrough, Underline } from 'lucide-react'

import { FormatButton } from './format-button'
import { SwatchRow } from './swatch-row'

// Mid-tone text colours and translucent highlights read on light and dark.
// TODO: tune the palette to the brand.
const TEXT_COLORS = [
  { name: 'Red', value: '#dc2626' },
  { name: 'Orange', value: '#ea580c' },
  { name: 'Yellow', value: '#ca8a04' },
  { name: 'Green', value: '#16a34a' },
  { name: 'Blue', value: '#2563eb' },
  { name: 'Purple', value: '#9333ea' },
] as const

const HIGHLIGHT_COLORS = [
  { name: 'Red', value: '#f8717166' },
  { name: 'Orange', value: '#fb923c66' },
  { name: 'Yellow', value: '#facc1566' },
  { name: 'Green', value: '#4ade8066' },
  { name: 'Blue', value: '#60a5fa66' },
  { name: 'Purple', value: '#c084fc66' },
] as const

/** The selection's colours; parsed spans carry '' for one they don't set. */
function styleOf(attrs: Record<string, unknown>): {
  color: string | null
  backgroundColor: string | null
} {
  const { color, backgroundColor } = attrs
  return {
    color: typeof color === 'string' && color ? color : null,
    backgroundColor:
      typeof backgroundColor === 'string' && backgroundColor
        ? backgroundColor
        : null,
  }
}

interface FormatMenuProps {
  editor: Editor
}

/** Appears over selected text: marks, text colour and highlight. */
export function FormatMenu({ editor }: FormatMenuProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isUnderline: current.isActive('underline'),
      isStrike: current.isActive('strike'),
      ...styleOf(current.getAttributes('textStyle')),
    }),
  })

  return (
    <BubbleMenu
      editor={editor}
      className="bg-popover text-muted-foreground flex flex-col gap-1.5 rounded-md border p-1.5 shadow-md print:hidden"
    >
      <div className="flex gap-0.5">
        <FormatButton
          label="Bold (⌘B)"
          isActive={state.isBold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-4" />
        </FormatButton>
        <FormatButton
          label="Italic (⌘I)"
          isActive={state.isItalic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-4" />
        </FormatButton>
        <FormatButton
          label="Underline (⌘U)"
          isActive={state.isUnderline}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <Underline className="size-4" />
        </FormatButton>
        <FormatButton
          label="Strikethrough (⌘⇧S)"
          isActive={state.isStrike}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough className="size-4" />
        </FormatButton>
      </div>
      <SwatchRow
        label="Text color"
        colors={TEXT_COLORS}
        current={state.color}
        onPick={(color) => editor.chain().focus().setColor(color).run()}
        onClear={() => editor.chain().focus().unsetColor().run()}
        renderSwatch={(color) => (
          <span className="text-sm font-semibold" style={{ color }}>
            A
          </span>
        )}
      />
      <SwatchRow
        label="Highlight"
        colors={HIGHLIGHT_COLORS}
        current={state.backgroundColor}
        onPick={(color) => {
          return editor.chain().focus().setBackgroundColor(color).run()
        }}
        onClear={() => editor.chain().focus().unsetBackgroundColor().run()}
        renderSwatch={(color) => (
          <span
            className="size-4 rounded-sm"
            style={{ backgroundColor: color }}
          />
        )}
      />
    </BubbleMenu>
  )
}
