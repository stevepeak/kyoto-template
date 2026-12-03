import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

import { band } from './auth-schema'

/**
 * What a brand-kit entry is: a font (a Google Font, linked rather than
 * uploaded), the band's logo, or a design element.
 */
export const BRAND_ASSET_KINDS = ['font', 'logo', 'element'] as const
export type BrandAssetKind = (typeof BRAND_ASSET_KINDS)[number]

/**
 * An entry in the band's brand kit — the fonts, logos and design elements its
 * flyers are made from, so every flyer looks like the band's.
 */
export const brandAsset = sqliteTable(
  'brand_asset',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: BRAND_ASSET_KINDS }).notNull(),
    /** A font's Google Fonts family, e.g. `Cormorant Garamond`; an image's label. */
    name: text('name').notNull(),
    /**
     * An image's `/api/brand-files/…`, set by `POST /api/brand-assets`; a
     * font's stylesheet, `https://fonts.googleapis.com/css2?family=…`.
     */
    url: text('url').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [
    index('brand_asset_band_idx').on(t.bandId, t.createdAt),
    index('brand_asset_url_idx').on(t.url),
  ],
)

/** One of the band's brand colours, in the order added. */
export const brandColor = sqliteTable(
  'brand_color',
  {
    id: text('id').primaryKey(),
    bandId: text('band_id')
      .notNull()
      .references(() => band.id, { onDelete: 'cascade' }),
    /** `#rrggbb`, lowercase. */
    hex: text('hex').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('brand_color_band_idx').on(t.bandId, t.createdAt)],
)

/**
 * The band's style guide: how its flyers and posts should look and sound —
 * looks, voice, must-haves and never-dos — as Markdown. AI assistants read it
 * through the app MCP (`get_brand_kit`) so every flyer follows one standard.
 */
export const brandGuide = sqliteTable('brand_guide', {
  bandId: text('band_id')
    .primaryKey()
    .references(() => band.id, { onDelete: 'cascade' }),
  markdown: text('markdown').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
})
