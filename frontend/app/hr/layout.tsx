"use client"

import React, { useState, useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Users, Briefcase, Calendar, Clock,
  CreditCard, FileText, Award, Bell, Settings,
  ChevronLeft, ChevronRight, LogOut
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/header'
import { isAuthenticated, getAuthRole, logout } from '@/lib/auth'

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

export default function HRLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    async function check() {
      const authed = await isAuthenticated()
      const role = getAuthRole()
      if (!authed || role !== 'hr') { router.replace('/login'); return }
      setReady(true)
    }
    check()
  }, [router])

  if (!ready) {
    return <div className="min-h-screen bg-gray-50 flex items-center justify-center"><div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" /></div>
  }

  const sidebarWidth = collapsed ? 64 : 256

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <motion.div
        className="fixed left-0 top-0 h-screen z-30 flex flex-col bg-gray-900 border-r border-gray-800 overflow-hidden"
        animate={{ width: sidebarWidth }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-5 border-b border-gray-800 flex-shrink-0">
          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center shadow-lg">
                  <span className="text-white font-black text-sm">A</span>
                </div>
                <div>
                  <h1 className="text-white font-bold text-base leading-none">ADYAPAN</h1>
                  <p className="text-gray-500 text-[9px] font-medium uppercase tracking-widest mt-0.5">HR Portal</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <Button variant="ghost" size="icon" onClick={() => setCollapsed(v => !v)}
            className={cn("w-8 h-8 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800", collapsed && "mx-auto")}>
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
          {hrMenuItems.map(item => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')
            return (
              <Link key={item.href} href={item.href}>
                <div className={cn(
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all",
                  isActive ? "bg-orange-500/15 text-orange-400" : "text-gray-400 hover:bg-gray-800 hover:text-gray-100"
                )}>
                  {isActive && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-orange-500 rounded-r-full" />}
                  <div className={cn("flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center", isActive ? "bg-orange-500/20" : "group-hover:bg-gray-700")}>
                    <Icon className={cn("w-4 h-4", isActive ? "text-orange-400" : "text-gray-400 group-hover:text-gray-200")} strokeWidth={2} />
                  </div>
                  {!collapsed && <span className={cn("text-sm font-medium truncate", isActive ? "text-orange-400" : "")}>{item.label}</span>}
                  {collapsed && (
                    <div className="absolute left-14 bg-gray-800 text-gray-100 text-xs font-medium rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap pointer-events-none shadow-xl border border-gray-700">
                      {item.label}
                    </div>
                  )}
                </div>
              </Link>
            )
          })}
        </nav>

        {/* Logout */}
        <div className="flex-shrink-0 px-3 py-3 border-t border-gray-800">
          <button onClick={async () => { await logout(); router.replace('/login') }}
            className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-all", collapsed && "justify-center")}>
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!collapsed && <span className="text-sm font-medium">Logout</span>}
          </button>
        </div>
      </motion.div>

      {/* Main */}
      <div className="flex flex-col" style={{ marginLeft: sidebarWidth, transition: 'margin-left 0.25s ease-in-out' }}>
        <div className="fixed top-0 right-0 z-20" style={{ left: sidebarWidth, transition: 'left 0.25s ease-in-out' }}>
          <Header />
        </div>
        <main className="overflow-x-hidden overflow-y-auto pt-16 min-h-screen bg-gray-50">
          {children}
        </main>
      </div>
    </div>
  )
}
