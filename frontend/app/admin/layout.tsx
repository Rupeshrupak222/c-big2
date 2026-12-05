'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  LayoutDashboard, Users, CalendarCheck, Clock, DollarSign,
  Briefcase, FileText, BarChart3, Bell,
  Target, ShoppingCart, Settings, LogOut, ChevronLeft,
  ChevronRight, X, Shield, Monitor, GraduationCap, Star, BadgeCheck, IndianRupee,
  UserCog, UserCheck, CalendarClock,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getVerifiedAuth, getAuthRole, logout, ensureInactivityWatcher } from '@/lib/auth'

const adminMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard',     href: '/admin/dashboard' },
  { icon: Target,          label: 'Leads',         href: '/admin/leads-panel' },
  { icon: CalendarClock,   label: 'Callbacks',     href: '/callbacks' },
  { icon: Users,           label: 'Lead Gen Team', href: '/lead-gen/dashboard' },
  { icon: GraduationCap,   label: 'Students',      href: '/admin/students' },
  { icon: ShoppingCart,    label: 'Sales',         href: '/admin/sales' },
  { icon: DollarSign,      label: 'Payments',      href: '/admin/payments' },
  { icon: IndianRupee,     label: 'Payroll',       href: '/admin/payroll' },
  { icon: UserCog,         label: 'Managers',      href: '/admin/managers' },
  { icon: Users,           label: 'Team Leaders',  href: '/admin/team-leads' },
  { icon: Users,           label: 'Employees',     href: '/admin/employees' },
  { icon: UserCheck,       label: 'Trainees',      href: '/admin/intern-pool' },
  { icon: CalendarCheck,   label: 'Attendance',    href: '/admin/attendance' },
  { icon: Clock,           label: 'Leaves',        href: '/admin/leaves' },
  { icon: Briefcase,       label: 'HR Updates',    href: '/admin/hr-updates' },
  { icon: BadgeCheck,      label: 'Onboarding',    href: '/admin/onboarding' },
  { icon: FileText,        label: 'Documents',     href: '/admin/documents' },
  { icon: BarChart3,       label: 'Performance',   href: '/admin/performance' },
  { icon: Bell,            label: 'Announcements', href: '/admin/announcements' },
  { icon: Monitor,         label: 'Tech Team',     href: '/tech-team' },
  { icon: BarChart3,       label: 'Reports',       href: '/admin/reports' },
  { icon: Monitor,         label: 'Displays',      href: '/admin/displays' },
  { icon: Star,            label: 'Student Feedbacks', href: '/admin/feedbacks' },
  { icon: Shield,          label: 'T&C Accepted',  href: '/terms-acceptance' },
  { icon: Bell,            label: 'Notifications', href: '/admin/notifications' },
  { icon: Settings,        label: 'Settings',      href: '/admin/settings' },
]

function AdminSidebar({
  collapsed, mobile, pathname, onClose, onCollapse, onLogout,
}: {
  collapsed: boolean; mobile?: boolean; pathname: string
  onClose?: () => void; onCollapse?: () => void; onLogout: () => void
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        {!collapsed && (
          <Link href="/admin/dashboard">
            <div className="flex items-center gap-3 min-w-0 cursor-pointer">
              <div className="relative flex-shrink-0 w-9 h-9">
                <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-orange-400 border-2 border-white dark:border-gray-900 rounded-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                <div className="flex items-center gap-1 mt-0.5">
                  <Shield className="w-2.5 h-2.5 text-orange-500" />
                  <p className="text-orange-500 text-[10px] font-bold uppercase tracking-widest">Admin Panel</p>
                </div>
              </div>
            </div>
          </Link>
        )}
        {mobile ? (
          <Button variant="ghost" size="icon" onClick={onClose} className="ml-auto w-8 h-8 rounded-lg">
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={onCollapse} className={cn('w-8 h-8 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all', collapsed && 'mx-auto')}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
        {adminMenuItems.map(item => {
          const Icon = item.icon
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <Link key={item.href} href={item.href} onClick={onClose} title={collapsed ? item.label : undefined} prefetch={true}>
              <div className={cn(
                'group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-150',
                active
                  ? 'bg-orange-500/15 text-orange-500 shadow-sm shadow-orange-500/10'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400',
                collapsed && 'justify-center',
              )}>
                {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full" />}
                <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', active ? 'bg-orange-500/20' : 'group-hover:bg-gray-100 dark:group-hover:bg-gray-700')}>
                  <Icon className={cn('w-4 h-4', active ? 'text-orange-500' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200')} strokeWidth={2} />
                </div>
                {!collapsed && <span className={cn('text-sm font-medium truncate', active ? 'text-orange-500' : '')}>{item.label}</span>}
                {collapsed && !mobile && (
                  <div className="absolute left-14 bg-gray-800 text-gray-100 text-xs font-medium rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap pointer-events-none shadow-xl border border-gray-700">
                    {item.label}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-gray-800 rotate-45 border-l border-b border-gray-700" />
                  </div>
                )}
              </div>
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="flex-shrink-0 px-3 py-3 border-t border-gray-200 dark:border-gray-800">
        <button onClick={onLogout} className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-all', collapsed && 'justify-center')}>
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  )
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      // Fast path: trust localStorage role for instant render
      const cachedRole = getAuthRole()
      if (cachedRole && ['admin', 'superadmin'].includes(cachedRole)) {
        setReady(true)
      }
      // Background verify — correct if stale
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        // Network blip — keep user if cached role is valid
        const stillCached = getAuthRole()
        if (stillCached && ['admin', 'superadmin'].includes(stillCached)) {
          setReady(true)
          return
        }
        router.replace('/login')
        return
      }
      if (!['admin', 'superadmin'].includes(verified.role)) {
        router.replace('/login')
        return
      }
      ensureInactivityWatcher()
      setReady(true)
    }
    void check()
    return () => { active = false }
  }, [router])

  useEffect(() => { setMobileOpen(false) }, [pathname])

  async function handleLogout() {
    await logout()
    window.location.replace('/login')
  }

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb]"><div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" /></div>
  }

  return (
    <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <motion.aside animate={{ width: collapsed ? 64 : 256 }} transition={{ duration: 0.2 }} className="h-full">
          <AdminSidebar collapsed={collapsed} pathname={pathname} onCollapse={() => setCollapsed(v => !v)} onLogout={handleLogout} />
        </motion.aside>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button aria-label="Close" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }} className="relative h-full w-[min(280px,88vw)] shadow-2xl">
              <AdminSidebar collapsed={false} mobile pathname={pathname} onClose={() => setMobileOpen(false)} onLogout={handleLogout} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className={cn('min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-64')}>
        <div className="sticky top-0 z-20"><Header onMenuClick={() => setMobileOpen(true)} /></div>
        <main className="app-main min-h-[calc(100vh-4rem)] overflow-x-hidden bg-[#f8f9fb] dark:bg-gray-950">
          {children}
        </main>
      </div>
    </div>
  )
}
