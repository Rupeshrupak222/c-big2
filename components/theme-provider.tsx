"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { type ThemeProviderProps } from "next-themes/dist/types"
import { ClientOnly } from "@/components/providers/client-only"

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <ClientOnly fallback={<div suppressHydrationWarning>{children}</div>}>
      <NextThemesProvider {...props} suppressHydrationWarning>
        {children}
      </NextThemesProvider>
    </ClientOnly>
  )
}