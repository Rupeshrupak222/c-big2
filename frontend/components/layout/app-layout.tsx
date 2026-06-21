"use client"

import React, { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { getAuthRole, getVerifiedAuth } from '@/lib/auth'

interface AppLayoutProps {
  children: React.ReactNode
}

const PROTECTED = [
  '/dashboard', '/students', '/courses', '/sales', '/payments',
  '/team-leads', '/team-members', '/leads', '/reports',
  '/notifications', '/settings', '/hr', '/employee-dashboard', '/tech-team',
  '/admin',
]

const TEAM_LEAD_ALLOWED = [
  '/team-leads', '/team-members', '/students', '/courses',
  '/sales', '/payments', '/leads', '/settings',
]

const TEAM_MEMBER_ALLOWED = [
  '/employee-dashboard', '/students', '/courses',
  '/sales', '/payments', '/leads', '/settings',
]

const TECH_ALLOWED = [
  '/tech-team', '/settings',
]

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  // Start null on both server and client to avoid hydration mismatch
  const [authState, setAuthState] = useState<null | 'ok' | 'redirect'>(null)

  const isProtected = PROTECTED.some(p => pathname.startsWith(p))
  const isLoginPage = pathname === '/login' || pathname === '/'

  // Track if we've done at least one full verification this session
  const hasVerifiedRef = React.useRef(false)

  // Set auth state immediately on client mount from localStorage (avoids long spinner)
  useEffect(() => {
    if (isProtected && getAuthRole()) {
      setAuthState('ok')
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true

    async function checkAuth() {
      // Fast path: use cached role from localStorage for instant rendering
      const cachedRole = getAuthRole()
      if (isProtected && cachedRole) {
        // Trust the local cache — render immediately
        setAuthState('ok')
      }

      // Don't auto-redirect from login page
      if (isLoginPage) {
        setAuthState('ok')
        return
      }

      // If we already have a cached role, do role-based checks immediately
      // without waiting for the network call
      if (cachedRole && isProtected) {
        if ((pathname === '/dashboard' || pathname === '/') && (cachedRole === 'admin' || cachedRole === 'superadmin')) {
          router.replace('/admin/dashboard')
          return
        }
        if (pathname === '/dashboard' && cachedRole === 'teamlead') {
          router.replace('/team-leads')
          return
        }
        if (pathname === '/dashboard' && cachedRole === 'teammember') {
          router.replace('/employee-dashboard')
          return
        }
        if (pathname === '/dashboard' && cachedRole === 'tech') {
          router.replace('/tech-team')
          return
        }
        if (pathname === '/dashboard' && cachedRole === 'tech_lead') {
          router.replace('/tech-team')
          return
        }
        if (cachedRole === 'teamlead' && !TEAM_LEAD_ALLOWED.some(p => pathname.startsWith(p))) {
          router.replace('/team-leads')
          return
        }
        if (cachedRole === 'teammember' && !TEAM_MEMBER_ALLOWED.some(p => pathname.startsWith(p))) {
          router.replace('/employee-dashboard')
          return
        }
        if (cachedRole === 'tech' && !TECH_ALLOWED.some(p => pathname.startsWith(p))) {
          router.replace('/tech-team')
          return
        }
        if (cachedRole === 'tech_lead' && !TECH_ALLOWED.some(p => pathname.startsWith(p))) {
          router.replace('/tech-team')
          return
        }
        if (cachedRole === 'hr' && !pathname.startsWith('/hr') && pathname !== '/tech-team') {
          router.replace('/hr/dashboard')
          return
        }
      }

      // Skip background verification on subsequent navigations if already verified once
      if (hasVerifiedRef.current && cachedRole) {
        return
      }

      // Background verification — won't block rendering if cachedRole exists
      const verified = await getVerifiedAuth()
      const authed = Boolean(verified)

      if (!active) return

      if (isProtected && !authed) {
        router.replace('/login')
        setAuthState('redirect')
        return
      }

      hasVerifiedRef.current = true
      setAuthState('ok')
    }

    checkAuth()

    return () => {
      active = false
    }
  }, [pathname, isProtected, isLoginPage, router])

  if (!isProtected) {
    return <>{children}</>
  }

  // HR routes have their own layout with sidebar
  if (pathname.startsWith('/hr')) {
    if (authState !== 'ok') {
      return <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950 flex items-center justify-center"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>
    }
    return <>{children}</>
  }

  // Admin routes have their own layout with sidebar — just pass auth guard
  if (pathname.startsWith('/admin')) {
    if (authState !== 'ok') {
      return <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950 flex items-center justify-center"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>
    }
    return <>{children}</>
  }

  if (authState !== 'ok') {
    return (
      <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const sidebarWidth = sidebarCollapsed ? 64 : 256
  const shellStyle = { '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties

  return (
    <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950" style={shellStyle}>
      <div className="fixed left-0 top-0 z-30 hidden h-dvh lg:block">
        <Sidebar onCollapsedChange={setSidebarCollapsed} />
      </div>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="absolute left-0 top-0 h-dvh max-w-[86vw]">
            <Sidebar
              isMobile
              onClose={() => setMobileSidebarOpen(false)}
              onNavigate={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-col transition-[margin-left] duration-300 ease-in-out lg:ml-[var(--sidebar-width)]">
        <div className="fixed left-0 right-0 top-0 z-20 h-16 transition-[left] duration-300 ease-in-out lg:left-[var(--sidebar-width)]">
          <Header onMenuClick={() => setMobileSidebarOpen(true)} />
        </div>

        <main className="app-main min-h-screen overflow-x-hidden overflow-y-auto bg-[#f8f9fb] pt-16 dark:bg-gray-950">
          {children}
        </main>
      </div>
    </div>
  )
}
