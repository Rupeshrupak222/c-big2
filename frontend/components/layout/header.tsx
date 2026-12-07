"use client"

import React, { useState, useEffect } from 'react'
import { Search, Bell, Plus, Moon, Sun, Menu, X, MessageSquare, Mail, Clock } from 'lucide-react'
import { io as socketIO } from 'socket.io-client'
import { apiUrl } from '@/lib/api-base'
import { CallbackBell } from '@/components/callbacks/CallbackBell'


import { useTheme } from 'next-themes'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { getAuthRole, logout } from '@/lib/auth'
import { useNotifications } from '@/lib/notifications-store'

const adminQuickAddOptions = [
  { label: 'Add Student', href: '/admin/students', icon: '🎓' },
  { label: 'Add Course', href: '/admin/courses', icon: '📚' },
  { label: 'Record Payment', href: '/admin/payments', icon: '💳' },
  { label: 'Add Team Leader', href: '/admin/team-leads', icon: '👥' },
  { label: 'View Reports', href: '/admin/reports', icon: '📊' },
]

const adminSearchRoutes = [
  { label: 'Dashboard', href: '/admin/dashboard', icon: '📊' },
  { label: 'Students', href: '/admin/students', icon: '🎓' },
  { label: 'Courses', href: '/admin/courses', icon: '📚' },
  { label: 'Sales', href: '/admin/sales', icon: '📈' },
  { label: 'Payments', href: '/admin/payments', icon: '💳' },
  { label: 'Team Leader', href: '/admin/team-leads', icon: '👥' },
  { label: 'Employee', href: '/admin/employees', icon: 'EM' },
  { label: 'Reports', href: '/admin/reports', icon: '📋' },
  { label: 'Notifications', href: '/admin/notifications', icon: '🔔' },
  { label: 'Settings', href: '/admin/settings', icon: '⚙️' },
]

const teamLeadQuickAddOptions = [
  { label: 'Add Lead', href: '/leads', icon: 'LD' },
  { label: 'View Employee', href: '/team-members', icon: 'EM' },
  { label: 'Record Sale', href: '/sales', icon: 'SL' },
  { label: 'View Reports', href: '/reports', icon: 'RP' },
]

const teamLeadSearchRoutes = [
  { label: 'My Dashboard', href: '/team-leads', icon: 'DB' },
  { label: 'Employee', href: '/team-members', icon: 'EM' },
  { label: 'Leads', href: '/leads', icon: 'LD' },
  { label: 'Sales', href: '/sales', icon: 'SL' },
  { label: 'Get Started', href: '/team-leads/get-started', icon: 'GS' },
  { label: 'Reports', href: '/reports', icon: 'RP' },
  { label: 'Notifications', href: '/notifications', icon: 'NT' },
  { label: 'Settings', href: '/settings', icon: 'ST' },
]

const hrQuickAddOptions = [
  { label: 'Add Employee', href: '/hr/employees', icon: 'EM' },
  { label: 'Mark Attendance', href: '/hr/attendance', icon: 'AT' },
  { label: 'Create Job', href: '/hr/recruitment', icon: 'JB' },
  { label: 'Post Announcement', href: '/hr/announcements', icon: 'AN' },
]

const hrSearchRoutes = [
  { label: 'HR Dashboard', href: '/hr/dashboard', icon: 'DB' },
  { label: 'Employees', href: '/hr/employees', icon: 'EM' },
  { label: 'Recruitment', href: '/hr/recruitment', icon: 'RC' },
  { label: 'Attendance', href: '/hr/attendance', icon: 'AT' },
  { label: 'Leaves', href: '/hr/leaves', icon: 'LV' },
  { label: 'Documents', href: '/hr/documents', icon: 'DC' },
  { label: 'Performance', href: '/hr/performance', icon: 'PF' },
  { label: 'Announcements', href: '/hr/announcements', icon: 'AN' },
  { label: 'Settings', href: '/hr/settings', icon: 'ST' },
]

import { useProfile } from '@/lib/use-profile'

interface HeaderProps {
  onMenuClick?: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const { theme, setTheme } = useTheme()
  const router = useRouter()
  const profile = useProfile()
  const role = getAuthRole()
  const isTeamLead = role === 'teamlead'
  const isHr = role === 'hr'
  const isTech = role === 'tech' || role === 'tech_lead'
  const quickAddOptions = isHr ? hrQuickAddOptions : isTeamLead ? teamLeadQuickAddOptions : adminQuickAddOptions
  const searchRoutes = isHr ? hrSearchRoutes : isTeamLead ? teamLeadSearchRoutes : adminSearchRoutes
  const { notifications, unreadCount } = useNotifications()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [liveNow, setLiveNow] = useState<Date | null>(null)
  const { toasts, addToast, removeToast } = useToast()

  useEffect(() => {
    setLiveNow(new Date())
    const interval = setInterval(() => {
      setLiveNow(new Date())
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const liveDateLabel = liveNow
    ? liveNow.toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : ''
  const liveTimeLabel = liveNow
    ? liveNow
        .toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
        .toUpperCase()
    : ''

  const initials = profile.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  // Direct messages unread notifications state
  const [unreadMsgThreads, setUnreadMsgThreads] = useState<any[]>([])
  const socketRef = React.useRef<any>(null)

  const fetchUnreadMessages = async () => {
    if (!profile?.email || !isTech) return
    try {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      const res = await fetch(apiUrl(`/messages/inbox${queryParams}`), { headers })
      if (res.ok) {
        const data = await res.json()
        if (Array.isArray(data)) {
          setUnreadMsgThreads(data.filter((t: any) => !t.read))
        }
      }
    } catch (e) {
      console.error('[Header fetchUnreadMessages] error:', e)
    }
  }

  useEffect(() => {
    if (!profile?.email || !isTech) return
    fetchUnreadMessages()
    
    // Connect to Socket.IO for real-time notifications in header
    const getSocketUrl = () => {
      const apiBase = process.env.NEXT_PUBLIC_API_URL
      if (apiBase) return apiBase.replace(/\/+$/, '')
      return `${window.location.protocol}//${window.location.hostname}:4000`
    }

    const socketUrl = getSocketUrl()
    const socket = socketIO(socketUrl, {
      auth: {
        token: localStorage.getItem('crm_access_token') || ''
      }
    })
    socketRef.current = socket

    socket.on('connect', () => {
      const token = localStorage.getItem('crm_access_token')
      const sessionId = localStorage.getItem('crm_session_id')
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const queryParams = sessionId ? `?sessionId=${sessionId}` : ''
      fetch(apiUrl(`/team/members${queryParams}`), { headers })
        .then(r => r.json())
        .then(members => {
          if (Array.isArray(members)) {
            const user = members.find((m: any) => m.email.toLowerCase() === profile.email.toLowerCase())
            const userId = user?.id || profile.email
            socket.emit('join', userId)
          }
        })
        .catch(() => socket.emit('join', profile.email))
    })

    socket.on('receive_message', () => {
      fetchUnreadMessages()
    })

    const handleMessagesRead = () => {
      fetchUnreadMessages()
    }
    window.addEventListener('messages-read', handleMessagesRead)

    return () => {
      socket.disconnect()
      window.removeEventListener('messages-read', handleMessagesRead)
    }
  }, [profile?.email, isTech])


  const searchResults = searchQuery.length > 0
    ? searchRoutes.filter(r => r.label.toLowerCase().includes(searchQuery.toLowerCase()))
    : []

  function handleSearchNav(href: string, label: string) {
    router.push(href)
    setSearchQuery('')
    setSearchFocused(false)
    setMobileSearchOpen(false)
  }

  async function handleLogout() {
    logout()
    router.replace('/login')
  }

  return (
    <>
      <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 shadow-sm">
        <div className="relative flex h-full w-full min-w-0 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 flex-shrink-0 rounded-lg text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 lg:hidden"
            onClick={onMenuClick}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </Button>

          {/* Search — desktop */}
          <div className="relative hidden min-w-0 flex-1 sm:block sm:max-w-xs md:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 z-10" />
            <Input
              placeholder={isHr ? 'Search HR modules...' : isTeamLead ? 'Search employees, leads, reports...' : 'Search students, courses, reports...'}
              className="pl-9 h-9 text-sm bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-lg focus-visible:ring-1 focus-visible:ring-orange-500"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {searchFocused && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50 overflow-hidden">
                {searchResults.map(r => (
                  <button key={r.href} onClick={() => handleSearchNav(r.href, r.label)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-left border-b border-gray-100 dark:border-gray-800 last:border-b-0 transition-colors">
                    <span className="text-base">{r.icon}</span>
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{r.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="ml-auto flex min-w-0 items-center gap-0">

            {/* Mobile search toggle */}
            <Button
              variant="ghost" size="icon"
              className="h-9 w-9 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 sm:hidden"
              onClick={() => setMobileSearchOpen(v => !v)}
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </Button>

            {/* Live Date & Time */}
            {liveNow && (
              <div
                className="hidden sm:flex items-center gap-1.5 mr-2 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/90 dark:bg-gray-800/80 text-xs text-gray-700 dark:text-gray-200 tabular-nums whitespace-nowrap select-none"
                title="Live Date & Time (IST)"
              >
                <Clock className="h-3.5 w-3.5 text-orange-500 flex-shrink-0" />
                <span className="hidden md:inline font-medium">{liveDateLabel}</span>
                <span className="hidden md:inline text-gray-300 dark:text-gray-600">•</span>
                <span className="font-semibold text-gray-900 dark:text-gray-100">{liveTimeLabel}</span>
              </div>
            )}

            {/* Theme Section */}
            <div className="flex items-center px-1">
              <Button
                variant="ghost" size="icon"
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="w-9 h-9 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              </Button>
            </div>

            {/* Direct Messages Section */}
            {isTech && (
              <div className="flex items-center px-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative w-9 h-9 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                      <Mail className="h-4 w-4" />
                      {unreadMsgThreads.length > 0 && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
                          className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-blue-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                          {unreadMsgThreads.reduce((sum, t) => sum + (t.unreadCount || 0), 0)}
                        </motion.span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1rem))] rounded-xl shadow-xl border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-0 overflow-hidden">
                    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                      <span className="font-semibold text-gray-900 dark:text-gray-100">Private Messages</span>
                      {unreadMsgThreads.length > 0 && (
                        <Badge className="bg-blue-100 text-blue-700 text-xs font-semibold border-0">
                          {unreadMsgThreads.length} conversation{unreadMsgThreads.length > 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                    {unreadMsgThreads.length === 0 && (
                      <div className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                        No unread messages
                      </div>
                    )}
                    {unreadMsgThreads.slice(0, 5).map((t) => (
                      <DropdownMenuItem key={t.partnerId}
                        className="flex flex-col items-start gap-1 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 border-b border-gray-100 dark:border-gray-800 last:border-b-0 cursor-pointer"
                        onClick={() => router.push(`/tech-team?tab=messages&userId=${t.partnerId}`)}>
                        <div className="flex w-full items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t.from_name}</p>
                          <span className="w-1.5 h-1.5 mt-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                        </div>
                        <p className="text-xs text-gray-500 truncate w-full">{t.message}</p>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuItem className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer" onClick={() => router.push('/tech-team?tab=messages')}>
                      <span className="w-full text-center text-sm font-semibold text-blue-600">View inbox</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Separator */}
            <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-1" />

            {/* Callback Bell */}
            {!isTech && (
              <div className="flex items-center px-1">
                <CallbackBell />
              </div>
            )}

            {/* Notifications Section */}            <div className="flex items-center px-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative w-9 h-9 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
                        className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-orange-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                        {unreadCount}
                      </motion.span>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[min(20rem,calc(100vw-1rem))] rounded-xl shadow-xl border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-0 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                    <span className="font-semibold text-gray-900 dark:text-gray-100">Notifications</span>
                    {unreadCount > 0 && <Badge className="bg-orange-100 text-orange-700 text-xs font-semibold border-0">{unreadCount} new</Badge>}
                  </div>
                  {notifications.length === 0 && (
                    <div className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                      No notifications
                    </div>
                  )}
                  {notifications.slice(0, 5).map((n) => (
                    <DropdownMenuItem key={n.id}
                      className="flex flex-col items-start gap-1 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 border-b border-gray-100 dark:border-gray-800 last:border-b-0 cursor-pointer"
                      onClick={() => router.push('/notifications')}>
                      <div className="flex w-full items-start justify-between gap-2">
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{n.title}</p>
                        {!n.isRead && <span className="w-1.5 h-1.5 mt-1 rounded-full bg-orange-500 flex-shrink-0" />}
                      </div>
                      <p className="text-xs text-gray-500">{n.message}</p>
                      <p className="text-[10px] text-gray-400">{n.createdAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuItem className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer" onClick={() => router.push('/notifications')}>
                    <span className="w-full text-center text-sm font-semibold text-orange-600">View all notifications</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Separator */}
            <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-1" />

            {/* User Profile Section */}
            <div className="flex items-center pl-2">
              <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-lg p-0 hover:bg-gray-100 dark:hover:bg-gray-800 overflow-hidden transition-all">
                  <Avatar className="h-8 w-8 rounded-lg">
                    <AvatarImage src={profile.avatarUrl || undefined} alt={profile.name} className="object-cover" />
                    <AvatarFallback className="bg-gradient-to-br from-orange-400 to-orange-600 text-white font-semibold rounded-lg text-sm">{initials}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[min(17rem,calc(100vw-1rem))] rounded-xl shadow-xl border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-0 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center gap-3">
                  <Avatar className="h-9 w-9 rounded-lg flex-shrink-0">
                    <AvatarImage src={profile.avatarUrl || undefined} className="object-cover" />
                    <AvatarFallback className="bg-gradient-to-br from-orange-400 to-orange-600 text-white font-semibold text-xs rounded-lg">{initials}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{profile.name}</p>
                    {profile.email && <p className="text-xs text-gray-500 truncate">{profile.email}</p>}
                    {isTeamLead && <p className="text-[10px] font-semibold uppercase tracking-wide text-orange-500 truncate">{profile.company}</p>}
                  </div>
                </div>
                {isTeamLead && (
                  <div className="space-y-1.5 border-b border-gray-100 px-4 py-3 text-xs dark:border-gray-800">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-gray-400">Team</span>
                      <span className="truncate font-semibold text-gray-700 dark:text-gray-200">{profile.company || 'Assigned Team'}</span>
                    </div>
                    {profile.phone && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-gray-400">Phone</span>
                        <span className="truncate font-medium text-gray-600 dark:text-gray-300">{profile.phone}</span>
                      </div>
                    )}
                    {profile.employeeId && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-gray-400">Employee ID</span>
                        <span className="truncate font-medium text-gray-600 dark:text-gray-300">{profile.employeeId}</span>
                      </div>
                    )}
                    {profile.designation && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-gray-400">Role</span>
                        <span className="truncate font-medium text-gray-600 dark:text-gray-300">{profile.designation}</span>
                      </div>
                    )}
                  </div>
                )}
                <div className="py-1">
                  {[
                    {
                      label: 'Profile',
                      href: role === 'hr' ? '/hr/profile'
                          : role === 'teamlead' ? '/team-leads/profile'
                          : role === 'teammember' ? '/employee-dashboard/profile'
                          : (role === 'tech' || role === 'tech_lead') ? '/tech-team/profile'
                          : '/admin/profile',
                    },
                    {
                      label: 'Settings',
                      href: role === 'hr' ? '/hr/settings'
                          : (role === 'tech' || role === 'tech_lead') ? '/settings'
                          : role === 'teamlead' ? '/settings'
                          : role === 'teammember' ? '/settings'
                          : '/admin/settings',
                    },
                    {
                      label: role === 'hr' ? 'Announcements'
                           : (role === 'tech' || role === 'tech_lead') ? 'Team Updates'
                           : role === 'teamlead' ? 'Announcements'
                           : 'Notifications',
                      href: role === 'hr' ? '/hr/announcements'
                          : (role === 'tech' || role === 'tech_lead') ? '/tech-team'
                          : role === 'teamlead' ? '/announcements'
                          : '/admin/notifications',
                    },
                  ].map(item => (
                    <DropdownMenuItem key={item.label}
                      className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                      onClick={() => router.push(item.href)}>
                      {item.label}
                    </DropdownMenuItem>
                  ))}
                </div>
                <DropdownMenuSeparator className="bg-gray-100 dark:bg-gray-800" />
                <DropdownMenuItem className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer" onClick={handleLogout}>
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile search bar — expands below header on small screens */}
      {mobileSearchOpen && (
        <div className="sm:hidden bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-3 py-2 relative z-40">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 z-10" />
            <Input
              autoFocus
              placeholder="Search..."
              className="pl-9 pr-9 h-9 text-sm bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700 rounded-lg focus-visible:ring-1 focus-visible:ring-orange-500 w-full"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => { setSearchFocused(false) }, 200)}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {searchFocused && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-lg z-50 overflow-hidden">
              {searchResults.map(r => (
                <button key={r.href} onClick={() => handleSearchNav(r.href, r.label)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-800 text-left border-b border-gray-100 dark:border-gray-800 last:border-b-0 transition-colors">
                  <span className="text-base">{r.icon}</span>
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{r.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}



      <ToastContainer toasts={toasts} onClose={removeToast} />
    </>
  )
}
