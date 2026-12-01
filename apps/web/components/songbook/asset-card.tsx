import type { ReactElement, ReactNode } from 'react'

export const assetButtonClass =
  'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50'

type AssetCardProps = {
  readonly label: string
  readonly width: number
  readonly height: number
  readonly usedIn: string
  /** The image, cropped to the asset's shape. */
  readonly children: ReactNode
  /** Buttons under it: upload, download, … */
  readonly actions: ReactNode
}

/** One image on the Marketing tab: how it looks, its size, where it's used. */
export function AssetCard({
  label,
  width,
  height,
  usedIn,
  children,
  actions,
}: AssetCardProps): ReactElement {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <div className="flex h-56 items-center justify-center">{children}</div>
      <div className="flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium text-foreground">{label}</h3>
          <span className="text-xs text-muted-foreground tabular-nums">
            {width} × {height}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{usedIn}</p>
      </div>
      <div className="-mx-2 flex flex-wrap gap-1">{actions}</div>
    </section>
  )
}
