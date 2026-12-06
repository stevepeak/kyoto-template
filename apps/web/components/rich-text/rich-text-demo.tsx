'use client'

import { useState } from 'react'

import { MarkdownEditor } from './markdown-editor'

const SAMPLE = `## Rich text, stored as Markdown

Select any words to open the **format menu** — bold, *italic*, underline,
strike, <span style="color: #2563eb">text colour</span> and
<span style="background-color: #facc1566">highlight</span>.

- Type \`**bold**\`, \`# Heading\` or \`- item\`
- Or use ⌘B, ⌘I and ⌘U`

/** Landing-page demo: the editor beside the Markdown it saves. */
export function RichTextDemo() {
  const [markdown, setMarkdown] = useState(SAMPLE)

  return (
    <section className="grid w-full max-w-3xl gap-4 md:grid-cols-2">
      <MarkdownEditor
        value={SAMPLE}
        onChange={setMarkdown}
        label="Demo editor"
        placeholder="Write something…"
      />
      <pre className="bg-muted text-muted-foreground overflow-auto rounded-md p-3 text-xs whitespace-pre-wrap">
        {markdown}
      </pre>
    </section>
  )
}
