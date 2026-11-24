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
  '/team-leads', '/team-members', '/leads', '/callbacks', '/reports',
  '/notifications', '/settings', '/hr', '/employee-dashboard', '/tech-team',
  '/admin', '/attendance', '/leaves', '/payroll', '/documents',
  '/announcements', '/terms-acceptance', '/feedback',
]

const TEAM_LEAD_ALLOWED = [
  '/team-leads', '/team-members', '/students', '/courses',
  '/sales', '/payments', '/leads', '/callbacks', '/settings', '/notifications', '/feedback',
  '/attendance', '/leaves', '/terms-acceptance',
]

const TEAM_MEMBER_ALLOWED = [
  '/employee-dashboard', '/students', '/courses',
  '/sales', '/payments', '/leads', '/callbacks', '/settings', '/feedback',
  '/attendance', '/leaves', '/notifications', '/terms-acceptance', '/feedback',
]

const TECH_ALLOWED = [
  '/tech-team', '/tech-team/team-members', '/settings', '/notifications', '/terms-acceptance',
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

  useEffect(() => {
    let active = true

    async function checkAuth() {
      // Don't auto-redirect from login page
      if (isLoginPage) {
        setAuthState('ok')
        return
      }

      if (!isProtected) {
        setAuthState('ok')
        return
      }

      // Fast path: if we have a cached role from a previously verified session,
      // render immediately while verifying in the background.
      const cachedRole = getAuthRole()
      if (cachedRole && hasVerifiedRef.current) {
        // Already fully verified this session — trust the cache
        setAuthState('ok')
        applyRoleRedirects(cachedRole, pathname, router)
        return
      }

      // Always verify with the backend on first load or cache miss
      // Show spinner until verified to prevent premature content display
      const verified = await getVerifiedAuth()
      if (!active) return

      if (!verified) {
        setAuthState('redirect')
        router.replace('/login')
        return
      }

      hasVerifiedRef.current = true
      setAuthState('ok')
      applyRoleRedirects(verified.role, pathname, router)
    }

    checkAuth()
    return () => { active = false }
  }, [pathname, isProtected, isLoginPage, router])

  function applyRoleRedirects(role: string, currentPath: string, nav: ReturnType<typeof useRouter>) {
    if ((currentPath === '/dashboard' || currentPath === '/') && (role === 'admin' || role === 'superadmin')) {
      nav.replace('/admin/dashboard'); return
    }
    if (currentPath === '/dashboard' && role === 'teamlead') { nav.replace('/team-leads'); return }
    if (currentPath === '/dashboard' && role === 'teammember') { nav.replace('/employee-dashboard'); return }
    if (currentPath === '/dashboard' && (role === 'tech' || role === 'tech_lead')) { nav.replace('/tech-team'); return }
    if (role === 'teamlead' && !TEAM_LEAD_ALLOWED.some(p => currentPath.startsWith(p))) { nav.replace('/team-leads'); return }
    if (role === 'teammember' && !TEAM_MEMBER_ALLOWED.some(p => currentPath.startsWith(p))) { nav.replace('/employee-dashboard'); return }
    if ((role === 'tech' || role === 'tech_lead') && !TECH_ALLOWED.some(p => currentPath.startsWith(p))) { nav.replace('/tech-team'); return }
    if (role === 'hr' && !currentPath.startsWith('/hr') && currentPath !== '/tech-team') { nav.replace('/hr/dashboard'); return }
  }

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
