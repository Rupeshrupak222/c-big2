'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { trackPageView } from '@/lib/visitor-api'

// Use localStorage so sessions persist across tab closes — enables returning visitor detection.
// Falls back gracefully if storage is unavailable (private browsing etc.)
const SESSION_KEY = 'adyapan_vsid'

function getOrCreateSessionId(): string {
  try {
    let sid = localStorage.getItem(SESSION_KEY)
    if (!sid) {
      sid = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
      localStorage.setItem(SESSION_KEY, sid)
    }
    return sid
  } catch {
    // Storage blocked (e.g. incognito with strict settings) — use in-memory id
    return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
  }
}

export function useVisitorTracking() {
  const pathname = usePathname()
  const sessionIdRef = useRef<string>('')
  const lastPageRef = useRef<string>('')
  const pageStartRef = useRef<number>(0)

  // Generate or retrieve session ID on mount
  useEffect(() => {
    if (typeof window === 'undefined') return
    sessionIdRef.current = getOrCreateSessionId()
  }, [])

  // Track page view on every navigation
  useEffect(() => {
    if (!sessionIdRef.current || !pathname) return

    const now = Date.now()
    const duration = pageStartRef.current ? Math.floor((now - pageStartRef.current) / 1000) : 0

    trackPageView({
      sessionId: sessionIdRef.current,
      page: pathname,
      referrer: lastPageRef.current || document.referrer || undefined,
      duration,
    }).catch(() => {})

    lastPageRef.current = pathname
    pageStartRef.current = now

    return () => {
      if (!sessionIdRef.current || !pageStartRef.current) return
      const finalDuration = Math.floor((Date.now() - pageStartRef.current) / 1000)
      trackPageView({
        sessionId: sessionIdRef.current,
        page: pathname,
        referrer: lastPageRef.current,
        duration: finalDuration,
      }).catch(() => {})
    }
  }, [pathname])
}

