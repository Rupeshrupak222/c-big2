"use client"

import React, { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Sidebar } from '@/components/layout/sidebar'
import { Header } from '@/components/layout/header'
import { isAuthenticated } from '@/lib/auth'

interface AppLayoutProps {
  children: React.ReactNode
}

const PROTECTED = [
  '/dashboard', '/students', '/courses', '/sales', '/payments',
  '/team-leads', '/team-members', '/leads', '/reports',
  '/notifications', '/settings',
]

export function AppLayout({ children }: AppLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // null = still checking, true = ok, false = redirect needed
  const [authState, setAuthState] = useState<null | 'ok' | 'redirect'>(null)

  const isProtected = PROTECTED.some(p => pathname.startsWith(p))
  const isLoginPage = pathname === '/login' || pathname === '/'

  useEffect(() => {
    const authed = isAuthenticated()

    if (isLoginPage && authed) {
      // Already logged in → skip login page
      router.replace('/dashboard')
      return
    }

    if (isProtected && !authed) {
      // Not logged in → send to login
      router.replace('/login')
      setAuthState('redirect')
      return
    }

    setAuthState('ok')
  }, [pathname, isProtected, isLoginPage, router])

  // Public pages (login) — always render immediately
  if (!isProtected) {
    return <>{children}</>
  }

  // Protected page — show spinner while checking
  if (authState !== 'ok') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  const sidebarWidth = sidebarCollapsed ? 64 : 256

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Fixed Sidebar */}
      <div className="fixed left-0 top-0 h-screen z-30">
        <Sidebar onCollapsedChange={setSidebarCollapsed} />
      </div>

      {/* Main area shifts right of sidebar */}
      <div
        className="flex flex-col"
        style={{ marginLeft: sidebarWidth, transition: 'margin-left 0.25s ease-in-out' }}
      >
        {/* Fixed Header */}
        <div
          className="fixed top-0 right-0 z-20"
          style={{ left: sidebarWidth, transition: 'left 0.25s ease-in-out' }}
        >
          <Header />
        </div>

        {/* Page content */}
        <main className="overflow-y-auto pt-16 min-h-screen bg-gray-50 dark:bg-gray-950">
          {children}
        </main>
      </div>
    </div>
  )
}
