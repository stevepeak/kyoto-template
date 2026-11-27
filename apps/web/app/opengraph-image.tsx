import { ImageResponse } from 'next/og'

import {
  BRAND_COLORS,
  PRODUCT_DESCRIPTION,
  PRODUCT_NAME,
  SHRUTI_TICKS,
} from '@/lib/brand'

// The link-preview card (Slack, iMessage, social). Rendered once at build
// and served as a static PNG; nested routes inherit it unless they add
// their own `opengraph-image`.

export const alt = PRODUCT_NAME
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpengraphImage(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 96,
        background: BRAND_COLORS.night,
        color: BRAND_COLORS.ivory,
      }}
    >
      <div style={{ display: 'flex', fontSize: 104, fontWeight: 700 }}>
        Shruti
        <span style={{ color: BRAND_COLORS.gold, fontWeight: 400 }}>Book</span>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 14,
          height: 72,
          marginTop: 32,
        }}
      >
        {SHRUTI_TICKS.map((isSvara, i) => (
          <div
            key={i}
            style={{
              width: 12,
              borderRadius: 6,
              height: isSvara ? 72 : 28 + (i % 3) * 8,
              background: isSvara ? BRAND_COLORS.gold : BRAND_COLORS.dim,
            }}
          />
        ))}
      </div>
      <div style={{ marginTop: 40, fontSize: 36, color: BRAND_COLORS.muted }}>
        {PRODUCT_DESCRIPTION}
      </div>
    </div>,
    size,
  )
}
