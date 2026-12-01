import {
  Extension,
  mergeAttributes,
  Node,
  ReactNodeViewRenderer,
} from '@tiptap/react'

import { PrintArtistsView } from './print-artists-view'
import { PrintHeaderView } from './print-header-view'

/** How a printed block looks; see `ROLE_CLASS` in the editor. */
export type PrintRole =
  'muted' | 'signature' | 'chordList' | 'lyric' | 'aside' | 'section' | 'blank'

/** A plain value kept on the node and shown as a `data-*` attribute. */
function dataAttr(args: { name: string; default: string | boolean | null }) {
  const { name } = args
  return {
    default: args.default,
    parseHTML: (element: HTMLElement) => {
      const value = element.getAttribute(`data-${name}`)
      if (typeof args.default === 'boolean') return value !== null
      return value
    },
    renderHTML: (attrs: Record<string, unknown>) => {
      const value = attrs[name]
      if (value === true) return { [`data-${name}`]: '' }
      return typeof value === 'string' ? { [`data-${name}`]: value } : {}
    },
  }
}

/** `role` styles a block; `repeat` draws a bar beside a block sung again.
 * New lines (Enter) keep them. */
const PrintBlocks = Extension.create({
  name: 'printBlocks',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading'],
        attributes: {
          role: dataAttr({ name: 'role', default: null }),
          repeat: dataAttr({ name: 'repeat', default: false }),
        },
      },
    ]
  },
})

/** The event's header image. */
const PrintCover = Node.create({
  name: 'printCover',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      src: { default: null },
      /** CSS `object-position`: the crop set on the Marketing tab. */
      position: {
        default: '50% 50%',
        renderHTML: ({ position }: { position: string }) => ({
          style: `object-position: ${position}`,
        }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'img[data-print-cover]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'img',
      mergeAttributes(HTMLAttributes, {
        'data-print-cover': '',
        alt: '',
        class: 'mb-4 h-[1.75in] w-full rounded-md object-cover',
      }),
    ]
  },
})

/** A heading block with an optional QR code beside it. */
const PrintHeader = Node.create({
  name: 'printHeader',
  group: 'block',
  content: 'block*',
  defining: true,
  addAttributes() {
    return {
      qrUrl: { default: null },
      qrSize: { default: 80 },
      qrTitle: { default: null },
      isRuled: { default: false },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-print-header]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-print-header': '' }),
      0,
    ]
  },
  addNodeView() {
    return ReactNodeViewRenderer(PrintHeaderView)
  },
})

/** The event's artists, as one piece. */
const PrintArtists = Node.create({
  name: 'printArtists',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      artists: { default: [] },
      isPhotoShown: { default: false },
      isLinkShown: { default: false },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-print-artists]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-print-artists': '' }),
    ]
  },
  addNodeView() {
    return ReactNodeViewRenderer(PrintArtistsView)
  },
})

/** The songs, flowing down one or two columns. */
const PrintColumns = Node.create({
  name: 'printColumns',
  group: 'block',
  content: 'block+',
  addAttributes() {
    return {
      count: {
        default: 1,
        parseHTML: (element: HTMLElement) => {
          return Number(element.getAttribute('data-count')) || 1
        },
        renderHTML: (attrs: Record<string, unknown>) => ({
          'data-count': String(attrs.count),
          style: `column-count: ${String(attrs.count)}`,
        }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-print-columns]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-print-columns': '',
        class: 'gap-x-[0.4in] [column-rule:1px_solid_#ddd]',
      }),
      0,
    ]
  },
})

/** One song of a set, kept whole in its column. */
const PrintSong = Node.create({
  name: 'printSong',
  group: 'block',
  content: 'block*',
  defining: true,
  parseHTML() {
    return [{ tag: 'section[data-print-song]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'section',
      mergeAttributes(HTMLAttributes, {
        'data-print-song': '',
        class:
          'mb-4 break-inside-avoid border-b border-[#ddd] pb-4 last:mb-0 last:border-b-0 last:pb-0',
      }),
      0,
    ]
  },
})

export const PRINT_NODES = [
  PrintBlocks,
  PrintCover,
  PrintHeader,
  PrintArtists,
  PrintColumns,
  PrintSong,
]
