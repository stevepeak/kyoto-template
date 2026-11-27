'use client'

import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps,
} from '@tiptap/react'
import { QRCodeSVG } from 'qrcode.react'
import type { ReactElement } from 'react'

/** A heading block with its QR code beside it, as `PrintedSong` laid it
 * out. The text is editable; the code isn't. */
export function PrintHeaderView({ node }: ReactNodeViewProps): ReactElement {
  const { qrUrl, qrSize, qrTitle, isRuled } = node.attrs
  return (
    <NodeViewWrapper
      data-print-header=""
      className={`flex items-start gap-4 break-after-avoid ${
        isRuled === true ? 'mb-4 border-b border-[#bbb] pb-3' : 'mb-2'
      }`}
    >
      <NodeViewContent className="min-w-0 flex-1" />
      {typeof qrUrl === 'string' && qrUrl ? (
        <div contentEditable={false} className="shrink-0">
          <QRCodeSVG
            value={qrUrl}
            size={typeof qrSize === 'number' ? qrSize : 80}
            marginSize={0}
            bgColor="#fff"
            fgColor="#111"
            title={typeof qrTitle === 'string' ? qrTitle : undefined}
          />
        </div>
      ) : null}
    </NodeViewWrapper>
  )
}
