'use client'

import { useEffect, useState } from 'react'

import { loadGoogleFont } from '@/lib/brand/google-fonts'

/** Loads a brand-kit font from Google Fonts: `null` while loading, then whether it loaded. */
export function useBrandFont(font: {
  name: string
  url: string
}): boolean | null {
  const { name, url } = font
  const [isLoaded, setIsLoaded] = useState<boolean | null>(null)

  useEffect(() => {
    let isCurrent = true
    void loadGoogleFont({ family: name, url }).then((ok) => {
      if (isCurrent) setIsLoaded(ok)
    })
    return () => {
      isCurrent = false
    }
  }, [name, url])

  return isLoaded
}
