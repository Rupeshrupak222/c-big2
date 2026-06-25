'use client'

import { useVisitorTracking } from '@/lib/use-visitor-tracking'

/**
 * Drop this into your root layout.
 * It tracks every page navigation automatically — no changes needed per page.
 */
export function VisitorTracker() {
  useVisitorTracking()
  return null // renders nothing
}
