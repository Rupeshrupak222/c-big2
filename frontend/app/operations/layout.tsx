'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Award, Bell, ChevronLeft, ChevronRight, FileBadge,
  LayoutDashboard, LogOut, Users, X,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getVerifiedAuth, getAuthRole, logout } from '@/lib/auth'

const menuItems = [
  { icon: LayoutDashboard, label: 'Dashboard',    href: '/operations' },
  { icon: Users,           label: 'Enrollments',  href: '/operations/enrollments' },
  { icon: Bell,            label: 'Reminders',    href: '/operations/reminders' },
  {
    icon: FileBadge,
    label: 'Certificates',
    children: [
      { label: 'Templates',           href: '/operations/certificates/templates' },
      { label: 'Issued Certificates', href: '/operations/certificates' },
      { label: 'Bulk Certificates',   href: '/operations/certificates/bulk' },
    ],
  },
]

function Sidebar({
  collapsed, mobile, pathname, onClose, onCollapse, onLogout,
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
    menuItems.forEach(item => {
      if (item.children) {
        const hasActive = item.children.some(c => pathname === c.href || pathname.startsWith(`${c.href}/`))
        if (hasActive) initial[item.label] = true
      }
    })
    return initial
  })

  useEffect(() => {
    menuItems.forEach(item => {
      if (item.children) {
        const hasActive = item.children.some(c => pathname === c.href || pathname.startsWith(`${c.href}/`))
        if (hasActive) setOpenMenus(prev => ({ ...prev, [item.label]: true }))
      }
    })
  }, [pathname])

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        {!collapsed && (
          <Link href="/operations">
            <div className="flex items-center gap-3 min-w-0 cursor-pointer">
              <div className="relative flex-shrink-0 w-9 h-9">
                <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-white dark:border-gray-900 rounded-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                <p className="text-gray-500 text-[10px] font-medium uppercase tracking-widest mt-0.5">Operations</p>
              </div>
            </div>
          </Link>
        )}
        {mobile ? (
          <Button variant="ghost" size="icon" onClick={onClose} className="ml-auto w-8 h-8 rounded-lg">
            <X className="h-4 w-4" />
          </Button>
        ) : (
          <Button variant="ghost" size="icon" onClick={onCollapse}
            className={cn('w-8 h-8 rounded-lg text-gray-500', collapsed && 'mx-auto')}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
        {menuItems.map(item => {
          const Icon = item.icon
          if (item.children) {
            const isOpen = !!openMenus[item.label]
            const hasActive = item.children.some(c => pathname === c.href || pathname.startsWith(`${c.href}/`))
            return (
              <div key={item.label}>
                <div
                  onClick={() => setOpenMenus(prev => ({ ...prev, [item.label]: !prev[item.label] }))}
                  className={cn(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors',
                    hasActive ? 'bg-orange-500/10 text-orange-500' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600',
                    collapsed && 'justify-center',
                  )}
                >
                  {hasActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full" />}
                  <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', hasActive ? 'bg-orange-500/20' : '')}>
                    <Icon className={cn('w-4 h-4', hasActive ? 'text-orange-400' : 'text-gray-500')} strokeWidth={2} />
                  </div>
                  {!collapsed && <span className={cn('text-sm font-medium flex-1', hasActive ? 'text-orange-400' : '')}>{item.label}</span>}
                </div>
                <AnimatePresence initial={false}>
                  {isOpen && !collapsed && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.15 }}
                      className="overflow-hidden pl-11 space-y-0.5 mt-0.5 ml-3 border-l border-gray-100">
                      {item.children.map(child => {
                        const childActive = pathname === child.href || pathname.startsWith(`${child.href}/`)
                        return (
                          <Link key={child.href} href={child.href} onClick={onClose}>
                            <div className={cn('px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors',
                              childActive ? 'text-orange-500 font-semibold bg-orange-500/5' : 'text-gray-500 hover:text-orange-500 hover:bg-orange-50'
                            )}>{child.label}</div>
                          </Link>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          }
          const active = pathname === item.href
          return (
            <Link key={item.href} href={item.href!} onClick={onClose}>
              <div className={cn(
                'relative group flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors',
                active ? 'bg-orange-500/15 text-orange-500' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600',
                collapsed && 'justify-center',
              )}>
                {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full" />}
                <div className={cn('flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center', active ? 'bg-orange-500/20' : '')}>
                  <Icon className={cn('w-4 h-4', active ? 'text-orange-400' : 'text-gray-500')} strokeWidth={2} />
                </div>
                {!collapsed && <span className={cn('text-sm font-medium', active ? 'text-orange-400' : '')}>{item.label}</span>}
              </div>
            </Link>
          )
        })}
      </nav>

      <div className="flex-shrink-0 px-3 py-3 border-t border-gray-200 dark:border-gray-800">
        <button onClick={onLogout}
          className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 hover:bg-red-500/10 hover:text-red-400 transition-all', collapsed && 'justify-center')}>
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  )
}

export default function OperationsLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    let active = true
    async function check() {
      const cachedRole = getAuthRole()
      if (cachedRole && ['operations', 'admin', 'superadmin'].includes(cachedRole)) setReady(true)
      const verified = await getVerifiedAuth()
      if (!active) return
      if (!verified || !['operations', 'admin', 'superadmin'].includes(verified.role)) {
        router.replace('/login')
        return
      }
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

  if (!ready) return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8f9fb]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
    </div>
  )

  return (
    <div className="min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <motion.aside animate={{ width: collapsed ? 64 : 256 }} transition={{ duration: 0.2 }} className="h-full">
          <Sidebar collapsed={collapsed} pathname={pathname} onCollapse={() => setCollapsed(v => !v)} onLogout={handleLogout} />
        </motion.aside>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
            <motion.aside initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="relative h-full w-[min(280px,88vw)] shadow-2xl">
              <Sidebar collapsed={false} mobile pathname={pathname} onClose={() => setMobileOpen(false)} onLogout={handleLogout} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className={cn('min-h-screen transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-64')}>
        <div className="sticky top-0 z-20"><Header onMenuClick={() => setMobileOpen(true)} /></div>
        <main className="min-h-[calc(100vh-4rem)] overflow-x-hidden bg-[#f8f9fb] dark:bg-gray-950">{children}</main>
      </div>
    </div>
  )
}
