"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>

// next-themes handles SSR/hydration correctly on its own when suppressHydrationWarning
// is set on <html> and <body>. Wrapping in ClientOnly caused children to render in
// two different React trees (fallback + provider), which violates the Rules of Hooks
// and triggers React Error #310 on hydration.
export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      {children}
    </NextThemesProvider>
  )
}
