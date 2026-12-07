'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3, Users, Target, LogOut, ChevronLeft,
  ChevronRight, X, Shield, ArrowLeft, CalendarClock,
  LayoutDashboard, TrendingUp, GraduationCap, Globe, FileEdit,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getVerifiedAuth, getAuthRole, logout, ensureInactivityWatcher } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'

const leadGenMenuItems = [
  { icon: BarChart3, label: 'Dashboard', href: '/lead-gen/dashboard' },
  { icon: Target, label: 'Leads Feed', href: '/lead-gen/leads' },
  { icon: CalendarClock, label: 'Callbacks', href: '/lead-gen/callbacks' },
  { icon: LayoutDashboard, label: 'Sales Dashboard', href: '/lead-gen/sales-dashboard' },
  { icon: TrendingUp, label: 'My Sales', href: '/lead-gen/my-sales' },
  { icon: GraduationCap, label: 'My Students', href: '/lead-gen/students' },
  { icon: Globe, label: 'Get Started', href: '/lead-gen/get-started' },
  { icon: FileEdit, label: 'Lead Form Editor', href: '/lead-gen/lead-form' },
]

function LeadGenSidebar({
  collapsed, mobile, pathname, onClose, onCollapse, onLogout,
}: {
  collapsed: boolean; mobile?: boolean; pathname: string
  onClose?: () => void; onCollapse?: () => void; onLogout: () => void
}) {
  const role = getAuthRole()
  const canEditLeadForm = role === 'admin' || role === 'superadmin' || role === 'manager' || role === 'teamlead'
  const visibleMenuItems = canEditLeadForm
    ? leadGenMenuItems
    : leadGenMenuItems.filter(item => item.href !== '/lead-gen/lead-form')
  const returnDestination = (role === 'admin' || role === 'superadmin')
    ? { label: 'Back to Admin Panel', href: '/admin/dashboard' }
    : role === 'manager'
    ? { label: 'Back to Manager Panel', href: '/manager/dashboard' }
    : null

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      {/* Logo Header */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        {!collapsed && (
          <Link href="/lead-gen/dashboard">
            <div className="flex items-center gap-3 min-w-0 cursor-pointer">
              <div className="relative flex-shrink-0 w-9 h-9">
                <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 border-2 border-white dark:border-gray-900 rounded-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                <div className="flex items-center gap-1 mt-0.5">
                  <Shield className="w-2.5 h-2.5 text-purple-600" />
                  <p className="text-purple-600 text-[10px] font-bold uppercase tracking-widest">Lead Gen Hub</p>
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

      {/* Navigation */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
        {visibleMenuItems.map(item => {
          const Icon = item.icon
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <Link key={item.href} href={item.href} onClick={onClose} title={collapsed ? item.label : undefined} prefetch={true}>
              <div className={cn(
                'group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-150',
                active
                  ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 shadow-sm shadow-purple-500/10'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-purple-50 dark:hover:bg-purple-500/10 hover:text-purple-600 dark:hover:text-purple-400',
                collapsed && 'justify-center',
              )}>
                {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-purple-600 rounded-r-full" />}
                <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', active ? 'bg-purple-500/20' : 'group-hover:bg-gray-100 dark:group-hover:bg-gray-700')}>
                  <Icon className={cn('w-4 h-4', active ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200')} strokeWidth={2} />
                </div>
                {!collapsed && <span className={cn('text-sm font-medium truncate', active ? 'text-purple-600 dark:text-purple-400 font-bold' : '')}>{item.label}</span>}
              </div>
            </Link>
          )
        })}

        {/* Role Return Link */}
        {returnDestination && (
          <Link href={returnDestination.href} onClick={onClose}>
            <div className={cn(
              'group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors mt-4 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-500/10 border border-orange-200/50 dark:border-orange-900/30',
              collapsed && 'justify-center'
            )}>
              <div className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-orange-500/10">
                <ArrowLeft className="w-4 h-4 text-orange-600" />
              </div>
              {!collapsed && <span className="text-xs font-semibold truncate">{returnDestination.label}</span>}
            </div>
          </Link>
        )}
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

export default function LeadGenLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    let active = true
    async function checkAccess() {
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        await logout()
        router.replace('/login')
        return
      }

      const r = verified.role
      const allowed =
        r === 'admin' ||
        r === 'superadmin' ||
        r === 'manager' ||
        ((r === 'teamlead' || r === 'teammember') && isLeadGenAccount(verified.user))

      if (!allowed) {
        if (r === 'teammember') router.replace('/employee-dashboard')
        else if (r === 'teamlead') router.replace('/team-leads')
        else if (r === 'hr') router.replace('/hr/dashboard')
        else if (r === 'tech' || r === 'tech_lead') router.replace('/tech-team')
        else if (r === 'operational_head') router.replace('/operations/dashboard')
        else router.replace('/login')
        return
      }

      ensureInactivityWatcher()
      setReady(true)
    }
    void checkAccess()
    return () => { active = false }
  }, [router])

  function handleLogout() {
    logout()
    router.replace('/login')
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-purple-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className={cn('hidden md:flex flex-col flex-shrink-0 transition-all duration-300 ease-in-out', collapsed ? 'w-16' : 'w-64')}>
        <LeadGenSidebar
          collapsed={collapsed}
          pathname={pathname}
          onCollapse={() => setCollapsed(!collapsed)}
          onLogout={handleLogout}
        />
      </aside>

      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 md:hidden backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile Drawer */}
      <div className={cn('fixed inset-y-0 left-0 z-50 w-64 md:hidden transform transition-transform duration-300 ease-in-out', mobileOpen ? 'translate-x-0' : '-translate-x-full')}>
        <LeadGenSidebar
          collapsed={false}
          mobile
          pathname={pathname}
          onClose={() => setMobileOpen(false)}
          onLogout={handleLogout}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Header onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
