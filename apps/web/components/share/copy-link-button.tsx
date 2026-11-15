'use client'

import { Check, Link as LinkIcon } from 'lucide-react'
import { useState } from 'react'

export type CopyLinkButtonProps = {
  url: string
  className?: string
}

export function CopyLinkButton({ url, className }: CopyLinkButtonProps) {
  const [isCopied, setIsCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(url)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  const label = isCopied ? 'Link copied' : 'Copy link'
  const Icon = isCopied ? Check : LinkIcon
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      title={label}
      className={className}
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  )
}
