'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { TermsModal, useTermsAccepted } from '@/components/ui/terms-modal'
import {
  Award,
  BadgeCheck,
  Bell,
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  FileBadge,
  LayoutDashboard,
  LogOut,
  Monitor,
  Settings,
  Users,
  X,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getVerifiedAuth, getAuthRole, logout } from '@/lib/auth'

const hrMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard',     href: '/hr/dashboard' },
  { icon: Users,           label: 'Employees',     href: '/hr/employees' },
  { icon: Briefcase,       label: 'Recruitment',   href: '/hr/recruitment' },
  { icon: Calendar,        label: 'Attendance',    href: '/hr/attendance' },
  { icon: Clock,           label: 'Leaves',        href: '/hr/leaves' },
  { icon: FileText,        label: 'Documents',     href: '/hr/documents' },
  {
    icon: FileBadge,
    label: 'Certification',
    children: [
      { label: 'Templates',            href: '/hr/certificates/templates' },
      { label: 'Issued Certificates',  href: '/hr/certificates' },
      { label: 'Bulk Certificates',    href: '/hr/certificates/bulk' },
    ],
  },
  { icon: Award,           label: 'Performance',   href: '/hr/performance' },
  { icon: Bell,            label: 'Announcements', href: '/hr/announcements' },
  { icon: Users,           label: 'Team Leaders',  href: '/hr/team-leaders' },
  { icon: Monitor,         label: 'Tech Team',     href: '/tech-team' },
  { icon: Settings,        label: 'Settings',      href: '/hr/settings' },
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
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    hrMenuItems.forEach(item => {
      if (item.children) {
        const hasActiveChild = item.children.some(child =>
          pathname === child.href || pathname.startsWith(`${child.href}/`)
        )
        if (hasActiveChild) {
          initial[item.label] = true
        }
      }
    })
    return initial
  })

  useEffect(() => {
    hrMenuItems.forEach(item => {
      if (item.children) {
        const hasActiveChild = item.children.some(child =>
          pathname === child.href || pathname.startsWith(`${child.href}/`)
        )
        if (hasActiveChild) {
          setOpenMenus(prev => ({ ...prev, [item.label]: true }))
        }
      }
    })
  }, [pathname])

  const toggleMenu = (label: string) => {
    setOpenMenus(prev => ({
      ...prev,
      [label]: !prev[label]
    }))
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        {!collapsed && (
          <Link href="/hr/dashboard">
            <div className="flex items-center gap-3 min-w-0 cursor-pointer">
              <div className="relative flex-shrink-0 w-9 h-9">
                <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-white dark:border-gray-900 rounded-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                <p className="text-gray-500 text-[10px] font-medium uppercase tracking-widest mt-0.5">HR Portal</p>
              </div>
            </div>
          </Link>
        )}
        {mobile ? (
          <Button variant="ghost" size="icon" onClick={onClose} className="ml-auto w-8 h-8 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100" aria-label="Close navigation">
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={onCollapse} className={cn('w-8 h-8 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-all', collapsed && 'mx-auto')} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
        {hrMenuItems.map(item => {
          const Icon = item.icon

          if (item.children) {
            const isMenuOpen = !!openMenus[item.label]
            const hasActiveChild = item.children.some(child =>
              pathname === child.href || pathname.startsWith(`${child.href}/`)
            )
            return (
              <div key={item.label} className="relative group">
                <div
                  onClick={() => toggleMenu(item.label)}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'group/item relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-150',
                    hasActiveChild
                      ? 'bg-orange-500/10 text-orange-500 shadow-sm shadow-orange-500/5'
                      : 'text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400',
                    collapsed && 'justify-center',
                  )}
                >
                  {hasActiveChild && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full shadow-sm shadow-orange-500/50" />}
                  <div className={cn(
                    'flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                    hasActiveChild ? 'bg-orange-500/20' : 'group-hover/item:bg-gray-100 dark:group-hover/item:bg-gray-700'
                  )}>
                    <Icon className={cn('w-4 h-4', hasActiveChild ? 'text-orange-400' : 'text-gray-500 dark:text-gray-400 group-hover/item:text-gray-900 dark:group-hover/item:text-gray-200')} strokeWidth={2} />
                  </div>
                  {!collapsed && (
                    <>
                      <span className={cn('text-sm font-medium truncate flex-1', hasActiveChild ? 'text-orange-400' : '')}>
                        {item.label}
                      </span>
                      <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-200 text-gray-400 group-hover/item:text-orange-400', isMenuOpen ? 'rotate-180' : '')} />
                    </>
                  )}

                  {/* Collapsed hover popup menu */}
                  {collapsed && !mobile && (
                    <div className="absolute left-14 bg-gray-800 text-gray-100 text-xs font-medium rounded-lg p-1 opacity-0 group-hover:opacity-100 transition-all duration-150 z-50 pointer-events-none group-hover:pointer-events-auto shadow-xl border border-gray-700 space-y-0.5 min-w-[160px]">
                      <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 uppercase border-b border-gray-700/50 mb-1">
                        {item.label}
                      </div>
                      {item.children.map(child => {
                        const childActive = child.href === '/hr/certificates'
                          ? (pathname === '/hr/certificates' || (pathname.startsWith('/hr/certificates/') && !pathname.startsWith('/hr/certificates/templates') && !pathname.startsWith('/hr/certificates/bulk')))
                          : (pathname === child.href || pathname.startsWith(`${child.href}/`))
                        return (
                          <Link key={child.href} href={child.href} onClick={onClose} className="block">
                            <div className={cn(
                              'px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer text-left',
                              childActive
                                ? 'text-orange-400 font-semibold bg-gray-700'
                                : 'text-gray-300 hover:text-white hover:bg-gray-700/50'
                            )}>
                              {child.label}
                            </div>
                          </Link>
                        )
                      })}
                      <div className="absolute left-0 top-5 -translate-x-1 w-2 h-2 bg-gray-800 rotate-45 border-l border-b border-gray-700" />
                    </div>
                  )}
                </div>

                {/* Sub-menu rendering for expanded state */}
                <AnimatePresence initial={false}>
                  {isMenuOpen && !collapsed && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.15, ease: 'easeInOut' }}
                      className="overflow-hidden pl-11 space-y-0.5 mt-0.5 ml-3 border-l border-gray-100 dark:border-gray-800"
                    >
                      {item.children.map(child => {
                        const childActive = child.href === '/hr/certificates'
                          ? (pathname === '/hr/certificates' || (pathname.startsWith('/hr/certificates/') && !pathname.startsWith('/hr/certificates/templates') && !pathname.startsWith('/hr/certificates/bulk')))
                          : (pathname === child.href || pathname.startsWith(`${child.href}/`))
                        return (
                          <Link key={child.href} href={child.href} onClick={onClose} className="block">
                            <div className={cn(
                              'group/child flex items-center px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer',
                              childActive
                                ? 'text-orange-500 font-semibold bg-orange-500/5'
                                : 'text-gray-500 dark:text-gray-400 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/5'
                            )}>
                              {child.label}
                            </div>
                          </Link>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          }

          // Render normal link item
          const active = pathname === item.href || pathname.startsWith(`${item.href!}/`)
          return (
            <Link key={item.href} href={item.href!} onClick={onClose} title={collapsed ? item.label : undefined}>
              <div className={cn(
                'group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-150',
                active
                  ? 'bg-orange-500/15 text-orange-500 shadow-sm shadow-orange-500/10'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400',
                collapsed && 'justify-center',
              )}>
                {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full shadow-sm shadow-orange-500/50" />}
                <div className={cn(
                  'flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors',
                  active ? 'bg-orange-500/20' : 'group-hover:bg-gray-100 dark:group-hover:bg-gray-700'
                )}>
                  <Icon className={cn('w-4 h-4', active ? 'text-orange-400' : 'text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200')} strokeWidth={2} />
                </div>
                {!collapsed && <span className={cn('text-sm font-medium truncate', active ? 'text-orange-400' : '')}>{item.label}</span>}

                {/* Collapsed tooltip */}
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
        <button onClick={onLogout} className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-all', collapsed && 'justify-center')}>
          <LogOut className="w-4 h-4 flex-shrink-0" />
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
  const [showTerms, setShowTerms] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      // Fast path: trust localStorage for instant render
      const cachedRole = getAuthRole()
      if (cachedRole && ['hr', 'admin', 'superadmin'].includes(cachedRole)) {
        setReady(true)
      }
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified) {
        // Network blip — keep user if cached role is valid
        const stillCached = getAuthRole()
        if (stillCached && ['hr', 'admin', 'superadmin'].includes(stillCached)) {
          setReady(true)
          return
        }
        router.replace('/login')
        return
      }
      if (verified.role !== 'hr' && verified.role !== 'admin' && verified.role !== 'superadmin') {
        router.replace('/login')
        return
      }
      // Show T&C for HR users, not admins
      if (verified.role === 'hr' && !useTermsAccepted()) setShowTerms(true)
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
      {showTerms && <TermsModal onAccept={() => setShowTerms(false)} />}
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <motion.aside
          animate={{ width: collapsed ? 64 : 256 }}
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
              className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="relative h-full w-[min(280px,88vw)] shadow-2xl"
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

      <div className={cn('min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-64')}>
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
