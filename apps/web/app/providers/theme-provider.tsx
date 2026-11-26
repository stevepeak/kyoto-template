'use client'

import { ThemeProvider as NextThemesProvider } from 'next-themes'
import type { ReactNode } from 'react'

// next-themes renders an inline <script> that sets the theme class before
// paint. React 19 warns about <script> rendered by client components; it only
// needs to run from the server HTML, so mark it inert on the client.
// https://github.com/pacocoursey/next-themes/issues/385
const scriptProps =
  typeof window === 'undefined'
    ? undefined
    : ({ type: 'application/json' } as const)

/** Light / dark / system theme, applied as a `.dark` class on <html>. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      scriptProps={scriptProps}
    >
      {children}
    </NextThemesProvider>
  )
}
