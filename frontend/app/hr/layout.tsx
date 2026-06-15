'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Award,
  Bell,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getVerifiedAuth, logout } from '@/lib/auth'

const hrMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/hr/dashboard' },
  { icon: Users, label: 'Employees', href: '/hr/employees' },
  { icon: Briefcase, label: 'Recruitment', href: '/hr/recruitment' },
  { icon: Calendar, label: 'Attendance', href: '/hr/attendance' },
  { icon: Clock, label: 'Leaves', href: '/hr/leaves' },
  { icon: CreditCard, label: 'Payroll', href: '/hr/payroll' },
  { icon: FileText, label: 'Documents', href: '/hr/documents' },
  { icon: Award, label: 'Performance', href: '/hr/performance' },
  { icon: Bell, label: 'Announcements', href: '/hr/announcements' },
  { icon: Settings, label: 'Settings', href: '/hr/settings' },
]

function HRSidebar({
  collapsed,
  mobile,
  pathname,
  onClose,
  onCollapse,
  onLogout,
}: {
  collapsed: boolean
  mobile?: boolean
  pathname: string
  onClose?: () => void
  onCollapse?: () => void
  onLogout: () => void
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-gray-950 text-white">
      <div className="flex h-16 flex-shrink-0 items-center justify-between border-b border-gray-800 px-4">
        {!collapsed && (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-sm font-black shadow-lg shadow-orange-950/30">A</div>
            <div>
              <p className="text-sm font-black tracking-wide">ADYAPAN</p>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-gray-500">HR Portal</p>
            </div>
          </div>
        )}
        {mobile ? (
          <Button variant="ghost" size="icon" onClick={onClose} className="ml-auto text-gray-400 hover:bg-gray-800 hover:text-white" aria-label="Close navigation">
            <X className="h-5 w-5" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={onCollapse} className={cn('text-gray-400 hover:bg-gray-800 hover:text-white', collapsed && 'mx-auto')} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <nav className="scrollbar-hide flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {hrMenuItems.map(item => {
          const Icon = item.icon
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <Link key={item.href} href={item.href} onClick={onClose} title={collapsed ? item.label : undefined}>
              <div className={cn(
                'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                active ? 'bg-orange-500/15 text-orange-400' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100',
                collapsed && 'justify-center px-2',
              )}>
                {active && <span className="absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-r bg-orange-500" />}
                <span className={cn('flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg', active ? 'bg-orange-500/20' : 'group-hover:bg-gray-700')}>
                  <Icon className="h-4 w-4" />
                </span>
                {!collapsed && <span className="truncate text-sm font-medium">{item.label}</span>}
              </div>
            </Link>
          )
        })}
      </nav>

      <div className="border-t border-gray-800 p-3">
        <button onClick={onLogout} className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-gray-400 transition hover:bg-red-500/10 hover:text-red-400', collapsed && 'justify-center')}>
          <LogOut className="h-4 w-4 flex-shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  )
}

export default function HRLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      const verified = await getVerifiedAuth()
      if (!active) return
      if (verified?.role !== 'hr') {
        router.replace('/login')
        return
      }
      setReady(true)
    }
    void check()
    return () => {
      active = false
    }
  }, [router])

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  async function handleLogout() {
    await logout()
    window.location.replace('/login')
  }

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb] dark:bg-gray-950"><div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" /></div>
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      <div className="fixed inset-y-0 left-0 z-30 hidden border-r border-gray-800 lg:block">
        <motion.aside
          animate={{ width: collapsed ? 80 : 256 }}
          transition={{ duration: 0.2 }}
          className="h-full"
        >
          <HRSidebar
            collapsed={collapsed}
            pathname={pathname}
            onCollapse={() => setCollapsed(value => !value)}
            onLogout={handleLogout}
          />
        </motion.aside>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              aria-label="Close navigation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/55"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="relative h-full w-[min(280px,88vw)] border-r border-gray-800 shadow-2xl"
            >
              <HRSidebar
                collapsed={false}
                mobile
                pathname={pathname}
                onClose={() => setMobileOpen(false)}
                onLogout={handleLogout}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className={cn('min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-20' : 'lg:pl-64')}>
        <div className="sticky top-0 z-20">
          <Header onMenuClick={() => setMobileOpen(true)} />
        </div>
        <main className="app-main min-h-[calc(100vh-4rem)] overflow-x-hidden bg-[#f8f9fb] dark:bg-gray-950">
          {children}
        </main>
      </div>
    </div>
  )
}
