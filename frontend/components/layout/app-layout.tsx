"use client"

import React, { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { getVerifiedAuth } from '@/lib/auth'

interface AppLayoutProps {
  children: React.ReactNode
}

const PROTECTED = [
  '/dashboard', '/students', '/courses', '/sales', '/payments',
  '/team-leads', '/team-members', '/leads', '/reports',
  '/notifications', '/settings', '/hr', '/employee-dashboard',
]

const TEAM_LEAD_ALLOWED = [
  '/team-leads', '/team-members', '/students', '/courses',
  '/sales', '/payments', '/settings',
]

const TEAM_MEMBER_ALLOWED = [
  '/employee-dashboard', '/students', '/courses',
  '/sales', '/payments', '/settings',
]

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [authState, setAuthState] = useState<null | 'ok' | 'redirect'>(null)

  const isProtected = PROTECTED.some(p => pathname.startsWith(p))
  const isLoginPage = pathname === '/login' || pathname === '/'

  useEffect(() => {
    let active = true

    async function checkAuth() {
      const verified = await getVerifiedAuth()
      const authed = Boolean(verified)
      const role = verified?.role || null
      const homePath = role === 'teamlead' ? '/team-leads' : role === 'teammember' ? '/employee-dashboard' : role === 'hr' ? '/hr/dashboard' : '/dashboard'

      if (!active) return

      if (isLoginPage && authed) {
        router.replace(homePath)
        return
      }

      if (pathname === '/dashboard' && role === 'teamlead') {
        router.replace('/team-leads')
        return
      }

      if (pathname === '/dashboard' && role === 'teammember') {
        router.replace('/employee-dashboard')
        return
      }

      if (isProtected && role === 'teamlead' && !TEAM_LEAD_ALLOWED.some(p => pathname.startsWith(p))) {
        router.replace('/team-leads')
        return
      }

      if (isProtected && role === 'teammember' && !TEAM_MEMBER_ALLOWED.some(p => pathname.startsWith(p))) {
        router.replace('/employee-dashboard')
        return
      }

      if (isProtected && role === 'hr' && !pathname.startsWith('/hr')) {
        router.replace('/hr/dashboard')
        return
      }

      if (isProtected && role === 'admin' && pathname.startsWith('/hr')) {
        router.replace('/dashboard')
        return
      }

      if (isProtected && !authed) {
        router.replace('/login')
        setAuthState('redirect')
        return
      }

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
        <div className="fixed left-0 right-0 top-0 z-20 transition-[left] duration-300 ease-in-out lg:left-[var(--sidebar-width)]">
          <Header onMenuClick={() => setMobileSidebarOpen(true)} />
        </div>

        <main className="app-main min-h-screen overflow-x-hidden overflow-y-auto bg-[#f8f9fb] pt-16 dark:bg-gray-950">
          {children}
        </main>
      </div>
    </div>
  )
}
