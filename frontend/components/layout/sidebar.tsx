"use client"

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  LayoutDashboard, GraduationCap, BookOpen, TrendingUp,
  CreditCard, Users, UserCheck, BarChart3, Bell, Settings,
  ChevronDown, ChevronLeft, ChevronRight, X, LogOut,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/ui/logo'
import { authFetch, getAuthRole, getAuthUserId, logout } from '@/lib/auth'

interface SidebarProps {
  className?: string
  onCollapsedChange?: (collapsed: boolean) => void
  isMobile?: boolean
  onClose?: () => void
  onNavigate?: () => void
}

type SidebarTeamLeader = {
  id: string
  name: string
  teamName: string
  memberCount: number
}

type TeamLeaderApiItem = {
  id: string
  name: string
  teamName?: string
  memberCount?: number
}

const adminMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
  { icon: GraduationCap, label: 'Students', href: '/students' },
  { icon: BookOpen, label: 'Courses', href: '/courses' },
  { icon: TrendingUp, label: 'Sales', href: '/sales' },
  { icon: CreditCard, label: 'Payments', href: '/payments' },
  { icon: Users, label: 'Team Leader', href: '/team-leads' },
  { icon: UserCheck, label: 'Employee', href: '/team-members' },
  { icon: BarChart3, label: 'Reports', href: '/reports' },
  { icon: Bell, label: 'Notifications', href: '/notifications' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

const teamLeadMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/team-leads' },
  { icon: GraduationCap, label: 'Students', href: '/students' },
  { icon: BookOpen, label: 'Courses', href: '/courses' },
  { icon: TrendingUp, label: 'Sales', href: '/sales' },
  { icon: CreditCard, label: 'Payments', href: '/payments' },
  { icon: UserCheck, label: 'Team Members', href: '/team-members' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

const teamMemberMenuItems = [
  { icon: LayoutDashboard, label: 'My Dashboard', href: '/employee-dashboard' },
  { icon: GraduationCap, label: 'My Students', href: '/students' },
  { icon: BookOpen, label: 'Courses', href: '/courses' },
  { icon: TrendingUp, label: 'My Sales', href: '/sales' },
  { icon: CreditCard, label: 'Payments', href: '/payments' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

export function Sidebar({ className, onCollapsedChange, isMobile = false, onClose, onNavigate }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [teamListOpen, setTeamListOpen] = useState(false)
  const [teamLeaders, setTeamLeaders] = useState<SidebarTeamLeader[]>([])
  const [teamLeadersLoading, setTeamLeadersLoading] = useState(false)
  const [teamLeadersError, setTeamLeadersError] = useState('')
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const role = getAuthRole()
  const isTeamLead = role === 'teamlead'
  const isTeamMember = role === 'teammember'
  const menuItems = isTeamMember ? teamMemberMenuItems : isTeamLead ? teamLeadMenuItems : adminMenuItems
  const selectedLeader = searchParams.get('leader')

  const toggleSidebar = () => {
    if (isMobile) {
      onClose?.()
      return
    }

    const next = !isCollapsed
    setIsCollapsed(next)
    onCollapsedChange?.(next)
  }

  useEffect(() => {
    if (isMobile) return
    onCollapsedChange?.(isCollapsed)
  }, [isCollapsed, isMobile, onCollapsedChange])

  useEffect(() => {
    if (pathname === '/team-leads') {
      setTeamListOpen(true)
    }
  }, [pathname])

  useEffect(() => {
    if (isTeamLead || isTeamMember) return

    const userId = getAuthUserId()
    if (!userId) {
      setTeamLeadersError('Admin login required')
      return
    }
    const adminUserId = userId

    let cancelled = false

    async function loadTeamLeaders() {
      try {
        setTeamLeadersLoading(true)
        const response = await authFetch('/admin/team-leaders')
        const data = await response.json()
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Unable to load team leaders')
        }

        if (!cancelled) {
          setTeamLeaders((data.teamLeaders || []).map((leader: TeamLeaderApiItem) => ({
            id: leader.id,
            name: leader.name,
            teamName: leader.teamName || 'Unassigned team',
            memberCount: leader.memberCount ?? 0,
          })))
          setTeamLeadersError('')
        }
      } catch (error) {
        if (!cancelled) {
          setTeamLeadersError(error instanceof Error ? error.message : 'Unable to load team leaders')
        }
      } finally {
        if (!cancelled) setTeamLeadersLoading(false)
      }
    }

    loadTeamLeaders()
    return () => {
      cancelled = true
    }
  }, [isTeamLead, isTeamMember])

  return (
    <motion.div
      className={cn(
        "relative h-dvh flex flex-col overflow-hidden bg-white dark:bg-gray-900",
        "border-r border-gray-200 dark:border-gray-800",
        className
      )}
      animate={{ width: isMobile ? 288 : isCollapsed ? 64 : 256 }}
      transition={{ duration: 0.25, ease: "easeInOut" }}
      style={{ willChange: 'width' }}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        <AnimatePresence mode="wait">
          {(!isCollapsed || isMobile) && (
            <Link href="/dashboard">
              <motion.div
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-3 min-w-0 cursor-pointer"
              >
                <div className="relative flex-shrink-0 w-9 h-9">
                  <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-white dark:border-gray-900 rounded-full" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                  <p className="text-gray-500 text-[10px] font-medium uppercase tracking-widest mt-0.5">
                    {isTeamMember ? 'Sales Member' : isTeamLead ? 'Team Marvel' : 'Adyapan Hub'}
                  </p>
                </div>
              </motion.div>
            </Link>
          )}
        </AnimatePresence>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className={cn(
            "flex-shrink-0 w-8 h-8 rounded-lg text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-all",
            isCollapsed && "mx-auto"
          )}
        >
          {isMobile ? <X className="h-4 w-4" /> : isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-hide">
        {menuItems.map((item) => {
          const Icon = item.icon
          const isTeamLeaderMenu = !isTeamLead && item.href === '/team-leads'
          const isActive = pathname === item.href

          if (isTeamLeaderMenu) {
            return (
              <div key={item.href}>
                <button
                  type="button"
                  onClick={() => setTeamListOpen(open => !open)}
                  aria-expanded={teamListOpen}
                  aria-controls="admin-team-leader-list"
                  className={cn(
                    "group relative flex w-full items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-150",
                    isActive
                      ? "bg-orange-500/15 text-orange-400"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100"
                  )}
                >
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-orange-500 rounded-r-full" />
                  )}
                  <div className={cn(
                    "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                    isActive ? "bg-orange-500/20" : "group-hover:bg-gray-100 dark:group-hover:bg-gray-700"
                  )}>
                    <Icon className={cn("w-4 h-4", isActive ? "text-orange-400" : "text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200")} strokeWidth={2} />
                  </div>
                  <AnimatePresence mode="wait">
                    {(!isCollapsed || isMobile) && (
                      <>
                        <motion.span
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -8 }}
                          transition={{ duration: 0.15 }}
                          className={cn("text-sm font-medium truncate flex-1 text-left", isActive ? "text-orange-400" : "")}
                        >
                          {item.label}
                        </motion.span>
                        <ChevronDown
                          className={cn(
                            "h-4 w-4 transition-transform",
                            teamListOpen && "rotate-180"
                          )}
                        />
                      </>
                    )}
                  </AnimatePresence>

                  {isCollapsed && !isMobile && (
                    <div className="absolute left-14 bg-gray-800 text-gray-100 text-xs font-medium rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap pointer-events-none shadow-xl border border-gray-700">
                      {item.label}
                      <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-gray-800 rotate-45 border-l border-b border-gray-700" />
                    </div>
                  )}
                </button>

                <AnimatePresence initial={false}>
                  {teamListOpen && (!isCollapsed || isMobile) && (
                    <motion.div
                      id="admin-team-leader-list"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div className="ml-11 mt-1 space-y-0.5 border-l border-gray-200 dark:border-gray-800 pl-3">
                        {teamLeadersLoading && (
                          <p className="px-3 py-2 text-xs text-gray-400">Loading team leaders...</p>
                        )}
                        {!teamLeadersLoading && teamLeadersError && (
                          <p className="px-3 py-2 text-xs text-red-500">{teamLeadersError}</p>
                        )}
                        {!teamLeadersLoading && !teamLeadersError && teamLeaders.length === 0 && (
                          <p className="px-3 py-2 text-xs text-gray-400">No team leaders found.</p>
                        )}
                        {teamLeaders.map(leader => {
                          const teamActive = pathname === '/team-leads' && selectedLeader === leader.id

                          return (
                            <Link key={leader.id} href={`/team-leads?leader=${leader.id}`} onClick={onNavigate}>
                              <div
                                className={cn(
                                  "rounded-md px-3 py-2 text-xs font-medium transition-colors",
                                  teamActive
                                    ? "bg-orange-500/15 text-orange-300"
                                    : "text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-200"
                                )}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate">{leader.name}</span>
                                  <span className={cn(
                                    "flex-shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full",
                                    teamActive
                                      ? "bg-orange-400/20 text-orange-300"
                                      : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
                                  )}>
                                    {leader.memberCount}
                                  </span>
                                </div>
                                <span className="block truncate text-[10px] font-normal opacity-70">{leader.teamName}</span>
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          }

          return (
            <Link key={item.href} href={item.href} onClick={onNavigate}>
              <motion.div
                className={cn(
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200",
                  isActive
                    ? "bg-orange-500/15 text-orange-500 shadow-sm shadow-orange-500/10"
                    : "text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400"
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full shadow-sm shadow-orange-500/50" />
                )}
                <div className={cn(
                  "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                  isActive ? "bg-orange-500/20" : "group-hover:bg-gray-100 dark:group-hover:bg-gray-700"
                )}>
                  <Icon className={cn("w-4 h-4", isActive ? "text-orange-400" : "text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200")} strokeWidth={2} />
                </div>
                <AnimatePresence mode="wait">
                  {(!isCollapsed || isMobile) && (
                    <motion.span
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -8 }}
                      transition={{ duration: 0.15 }}
                      className={cn("text-sm font-medium truncate", isActive ? "text-orange-400" : "")}
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>

                {/* Collapsed tooltip */}
                {isCollapsed && !isMobile && (
                  <div className="absolute left-14 bg-gray-800 text-gray-100 text-xs font-medium rounded-lg px-3 py-2 opacity-0 group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap pointer-events-none shadow-xl border border-gray-700">
                    {item.label}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-2 h-2 bg-gray-800 rotate-45 border-l border-b border-gray-700" />
                  </div>
                )}
              </motion.div>
            </Link>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="flex-shrink-0 px-3 py-3 border-t border-gray-200 dark:border-gray-800">
        <button
          onClick={async () => { await logout(); window.location.replace('/login') }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-all",
            (isCollapsed && !isMobile) && "justify-center"
          )}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {(!isCollapsed || isMobile) && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </motion.div>
  )
}







