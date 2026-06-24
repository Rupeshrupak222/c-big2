"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { ClientOnly } from "@/components/providers/client-only"

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider>

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <ClientOnly fallback={<div suppressHydrationWarning>{children}</div>}>
      <NextThemesProvider {...props}>
        {children}
      </NextThemesProvider>
    </ClientOnly>
  )
}
