import { TextStyle } from '@tiptap/extension-text-style'

/** textStyle attribute (from `Color` / `BackgroundColor`) ↔ CSS property. */
const STYLE_PROPERTIES = [
  ['color', 'color'],
  ['backgroundColor', 'background-color'],
] as const

const OPEN_TAG = /^<span style="([^"]*)">/i
const CLOSE_TAG = '</span>'

/** A value that stays inside one declaration and the attribute's quotes. */
function isSafeValue(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && !/[;{}"<>]/.test(value)
}

function toStyle(attrs: Record<string, unknown>): string {
  return STYLE_PROPERTIES.filter(([attr]) => isSafeValue(attrs[attr]))
    .map(([attr, property]) => `${property}: ${String(attrs[attr])}`)
    .join('; ')
}

function fromStyle(style: string): Record<string, string> {
  const attrs: Record<string, string> = {}
  for (const declaration of style.split(';')) {
    const [property, ...rest] = declaration.split(':')
    const value = rest.join(':').trim()
    const match = STYLE_PROPERTIES.find(([, css]) => css === property?.trim())
    if (match && isSafeValue(value)) attrs[match[0]] = value
  }
  return attrs
}

/**
 * `TextStyle` has no Markdown syntax, so colours are written as inline
 * `<span style="…">`. Its own tokenizer (like Underline's `<u>`) parses the
 * span's contents as Markdown, so `<span …>**bold**</span>` keeps its bold.
 */
export const TextStyleMarkdown = TextStyle.extend({
  renderMarkdown(node, helpers) {
    const style = toStyle(node.attrs ?? {})
    const children = helpers.renderChildren(node)
    return style ? `<span style="${style}">${children}</span>` : children
  },
  markdownTokenizer: {
    name: 'textStyle',
    level: 'inline',
    start(src) {
      return src.toLowerCase().indexOf('<span style=')
    },
    tokenize(src, _tokens, lexer) {
      const open = OPEN_TAG.exec(src)
      if (!open) return
      // textStyle marks never nest, so the first close tag is ours.
      const end = src.toLowerCase().indexOf(CLOSE_TAG, open[0].length)
      if (end === -1) return
      const text = src.slice(open[0].length, end)
      return {
        type: 'textStyle',
        raw: src.slice(0, end + CLOSE_TAG.length),
        text,
        style: open[1],
        tokens: lexer.inlineTokens(text),
      }
    },
  },
  parseMarkdown(token, helpers) {
    const style = typeof token.style === 'string' ? token.style : ''
    return helpers.applyMark(
      'textStyle',
      helpers.parseInline(token.tokens ?? []),
      fromStyle(style),
    )
  },
})
