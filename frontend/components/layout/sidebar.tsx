"use client"

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { 
  LayoutDashboard, GraduationCap, BookOpen, TrendingUp,
  CreditCard, Users, UserCheck, BarChart3, BarChart2, Bell, Settings,
  CalendarCheck, Clock, MessageSquare, FileText, Megaphone,
  ChevronLeft, ChevronRight, X, LogOut, Target, Monitor, Globe, Shield, Star, CalendarClock, FileEdit,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { getAuthRole, logout } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { useProfile } from '@/lib/use-profile'

interface SidebarProps {
  className?: string
  onCollapsedChange?: (collapsed: boolean) => void
  isMobile?: boolean
  onClose?: () => void
  onNavigate?: () => void
}

const adminMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard',     href: '/admin/dashboard' },
  { icon: Target,          label: 'Leads',         href: '/admin/leads-panel' },
  { icon: CalendarClock,   label: 'Callbacks',     href: '/callbacks' },
  { icon: GraduationCap,   label: 'Students',      href: '/admin/students' },
  { icon: BookOpen,        label: 'Courses',        href: '/admin/courses' },
  { icon: TrendingUp,      label: 'Sales',         href: '/admin/sales' },
  { icon: CreditCard,      label: 'Payments',      href: '/admin/payments' },
  { icon: Users,           label: 'Team Leaders',  href: '/admin/team-leads' },
  { icon: UserCheck,       label: 'Employees',     href: '/admin/employees' },
  { icon: CalendarCheck,   label: 'Attendance',    href: '/admin/attendance' },
  { icon: Clock,           label: 'Leaves',        href: '/admin/leaves' },
  { icon: MessageSquare,   label: 'Messages',      href: '/admin/messages' },
  { icon: FileText,        label: 'Documents',     href: '/admin/documents' },
  { icon: Megaphone,       label: 'Announcements', href: '/admin/announcements' },
  { icon: Monitor,         label: 'Tech Team',     href: '/tech-team' },
  { icon: BarChart3,       label: 'Reports',       href: '/admin/reports' },
  { icon: BarChart2,       label: 'Employee Analytics', href: '/admin/employee-analytics' },
  { icon: Globe,           label: 'Visitors',      href: '/admin/visitors' },
  { icon: Shield,          label: 'T&C Accepted',  href: '/terms-acceptance' },
  { icon: Bell,            label: 'Notifications', href: '/admin/notifications' },
  { icon: Settings,        label: 'Settings',      href: '/admin/settings' },
]

const teamLeadMenuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/team-leads' },
  { icon: Target, label: 'Lead Gen Team', href: '/lead-gen/dashboard' },
  { icon: Target, label: 'Leads', href: '/leads' },
  { icon: CalendarClock, label: 'Callbacks', href: '/callbacks' },
  { icon: GraduationCap, label: 'Students', href: '/students' },
  { icon: BookOpen, label: 'Courses', href: '/courses' },
  { icon: TrendingUp, label: 'Sales', href: '/sales' },
  { icon: CreditCard, label: 'Payments', href: '/payments' },
  { icon: UserCheck, label: 'Team Members', href: '/team-members' },
  { icon: Globe, label: 'Get Started', href: '/team-leads/get-started' },
  { icon: FileEdit, label: 'Lead Form Editor', href: '/team-leads/lead-form' },
  { icon: Star, label: 'My Feedback', href: '/feedback' },
  { icon: Shield, label: 'T&C', href: '/terms-acceptance' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

const teamMemberMenuItems = [
  { icon: LayoutDashboard, label: 'My Dashboard', href: '/employee-dashboard' },
  { icon: Target, label: 'Lead Gen Portal', href: '/lead-gen/dashboard' },
  { icon: Target, label: 'My Leads', href: '/leads' },
  { icon: CalendarClock, label: 'Callbacks', href: '/callbacks' },
  { icon: GraduationCap, label: 'My Students', href: '/students' },
  { icon: BookOpen, label: 'Courses', href: '/courses' },
  { icon: TrendingUp, label: 'My Sales', href: '/sales' },
  { icon: Globe, label: 'Get Started', href: '/employee-dashboard/get-started' },
  { icon: Star, label: 'My Feedback', href: '/feedback' },
  { icon: Shield, label: 'T&C', href: '/terms-acceptance' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

const techMenuItems = [
  { icon: Monitor, label: 'Tech Team', href: '/tech-team' },
  { icon: UserCheck, label: 'Team Members', href: '/tech-team/members' },
  { icon: Shield, label: 'T&C', href: '/terms-acceptance' },
  { icon: Settings, label: 'Settings', href: '/settings' },
]

export function Sidebar({ className, onCollapsedChange, isMobile = false, onClose, onNavigate }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const pathname = usePathname()
  const router = useRouter()
  const role = getAuthRole()
  const profile = useProfile()
  const isTeamLead = role === 'teamlead'
  const isTeamMember = role === 'teammember'
  const isTech = role === 'tech' || role === 'tech_lead'
  const teamName = (isTeamLead || isTeamMember) ? profile.company : ''
  const canSeeLeadGen = useMemo(
    () => isLeadGenAccount({ ...profile, role: role || undefined }),
    [profile, role],
  )
  const menuItems = useMemo(() => {
    if (isTeamMember) {
      return canSeeLeadGen
        ? teamMemberMenuItems
        : teamMemberMenuItems.filter(item => item.href !== '/lead-gen/dashboard')
    }
    if (isTeamLead) {
      return canSeeLeadGen
        ? teamLeadMenuItems
        : teamLeadMenuItems.filter(item => item.href !== '/lead-gen/dashboard')
    }
    return isTech ? techMenuItems : adminMenuItems
  }, [isTeamMember, isTeamLead, isTech, canSeeLeadGen])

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

  const sidebarWidth = isMobile ? 288 : isCollapsed ? 64 : 256

  return (
    <div
      className={cn(
        "relative h-dvh flex flex-col overflow-hidden bg-white dark:bg-gray-900",
        "border-r border-gray-200 dark:border-gray-800",
        "transition-[width] duration-200 ease-in-out",
        className
      )}
      style={{ width: sidebarWidth }}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
        {(!isCollapsed || isMobile) && (
          <Link href={isTeamMember ? '/employee-dashboard' : isTeamLead ? '/team-leads' : isTech ? '/tech-team' : '/admin/dashboard'}>
            <div className="flex items-center gap-3 min-w-0 cursor-pointer">
              <div className="relative flex-shrink-0 w-9 h-9">
                <img src="/newlogo.png" alt="Adyapan" className="w-9 h-9 rounded-full object-cover" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 border-2 border-white dark:border-gray-900 rounded-full" />
              </div>
              <div className="min-w-0">
                <h1 className="text-gray-900 dark:text-white font-bold text-base leading-none tracking-tight">ADYAPAN</h1>
                <p className="text-gray-500 text-[10px] font-medium uppercase tracking-widest mt-0.5">
                  {isTeamMember ? (teamName || 'Inside Sales Specialist') : isTeamLead ? (teamName || 'Team Leader') : isTech ? 'Team Rupesh' : 'Adyapan Hub'}
                </p>
              </div>
            </div>
          </Link>
        )}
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
          // Exact match OR starts with href/ (but avoid parent matching child routes)
          const isExact = pathname === item.href
          const isChild = pathname.startsWith(item.href + '/')
          // Don't highlight parent if a more specific sibling menu item matches
          const hasMoreSpecificMatch = menuItems.some(m => m.href !== item.href && m.href.startsWith(item.href) && (pathname === m.href || pathname.startsWith(m.href + '/')))
          const isActive = isExact || (isChild && !hasMoreSpecificMatch)

          return (
            <Link key={item.href} href={item.href} onClick={() => { onNavigate?.(); window.dispatchEvent(new Event('sidebar-nav')) }} prefetch={true}>
              <div
                className={cn(
                  "group relative flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-150",
                  isActive
                    ? "bg-orange-500/15 text-orange-500 shadow-sm shadow-orange-500/10"
                    : "text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 hover:text-orange-600 dark:hover:text-orange-400"
                )}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-orange-500 rounded-r-full shadow-sm shadow-orange-500/50" />
                )}
                <div className={cn(
                  "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors",
                  isActive ? "bg-orange-500/20" : "group-hover:bg-gray-100 dark:group-hover:bg-gray-700"
                )}>
                  <Icon className={cn("w-4 h-4", isActive ? "text-orange-400" : "text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200")} strokeWidth={2} />
                </div>
                {(!isCollapsed || isMobile) && (
                  <span className={cn("text-sm font-medium truncate", isActive ? "text-orange-400" : "")}>
                    {item.label}
                  </span>
                )}

                {/* Collapsed tooltip */}
                {isCollapsed && !isMobile && (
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
        <button
          onClick={() => { logout(); router.replace('/login') }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-500 dark:text-gray-400 hover:bg-red-500/10 hover:text-red-400 transition-all",
            (isCollapsed && !isMobile) && "justify-center"
          )}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {(!isCollapsed || isMobile) && <span className="text-sm font-medium">Logout</span>}
        </button>
      </div>
    </div>
  )
}
