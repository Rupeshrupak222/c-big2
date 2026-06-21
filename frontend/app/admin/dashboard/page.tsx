'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, Users, DollarSign, TrendingUp, Target, CalendarCheck, Clock, Briefcase, PhoneCall, PhoneIncoming } from 'lucide-react'
import { useAdminLiveData } from '@/lib/use-admin-live-data'
import { formatCurrency } from '@/lib/utils'
import Link from 'next/link'

function StatCard({ title, value, icon: Icon, color, href }: { title: string; value: string | number; icon: React.ElementType; color: string; href?: string }) {
  const card = (
    <div className={`relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-all overflow-hidden cursor-pointer`}>
      <div className={`absolute top-0 left-0 right-0 h-1 ${color}`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{title}</p>
        <div className={`w-9 h-9 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center`}>
          <Icon className="w-5 h-5 text-gray-500" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  )
  return href ? <Link href={href}>{card}</Link> : card
}

export default function AdminDashboardPage() {
  const { dashboard, loading, error, isLive, lastUpdated, reload } = useAdminLiveData()
  const s = dashboard?.summary

  const stats = [
    { title: 'Employees',       value: loading ? '...' : (s?.totalEmployees ?? 0).toLocaleString(),   icon: Briefcase,     color: 'bg-gradient-to-r from-blue-400 to-blue-500',     href: '/admin/employees' },
    { title: 'Total Leads',     value: loading ? '...' : (s?.totalLeads ?? 0).toLocaleString(),       icon: PhoneCall,     color: 'bg-gradient-to-r from-purple-400 to-purple-500', href: '/leads' },
    { title: 'Connected',       value: loading ? '...' : (s?.connectedLeads ?? 0).toLocaleString(),   icon: PhoneIncoming, color: 'bg-gradient-to-r from-green-400 to-green-500',   href: '/leads' },
    { title: 'Total Sales',     value: loading ? '…' : (s?.totalSales ?? 0).toLocaleString(),         icon: TrendingUp,    color: 'bg-gradient-to-r from-orange-400 to-orange-500',  href: '/sales' },
    { title: 'Team Leaders',    value: loading ? '...' : (s?.totalTeamLeaders ?? 0).toLocaleString(), icon: Target,        color: 'bg-gradient-to-r from-indigo-400 to-indigo-500',  href: '/team-leads' },
    { title: 'Total Revenue',   value: loading ? '…' : formatCurrency(s?.totalRevenue ?? 0),          icon: DollarSign,    color: 'bg-gradient-to-r from-amber-400 to-amber-500',    href: '/sales' },
    { title: 'Pending',         value: loading ? '…' : formatCurrency(s?.pendingAmount ?? 0),         icon: TrendingUp,    color: 'bg-gradient-to-r from-violet-400 to-violet-500',  href: '/admin/payroll' },
    { title: 'Total Students',  value: loading ? '…' : (s?.totalStudents ?? 0).toLocaleString(),      icon: Users,         color: 'bg-gradient-to-r from-sky-400 to-sky-500',        href: '/students' },
    { title: 'Enrollments',     value: loading ? '…' : (s?.totalEnrollments ?? 0).toLocaleString(),   icon: CalendarCheck, color: 'bg-gradient-to-r from-teal-400 to-teal-500',      href: '/sales' },
    { title: 'Overdue',         value: loading ? '…' : formatCurrency(s?.overdueAmount ?? 0),         icon: Clock,         color: 'bg-gradient-to-r from-red-400 to-red-500',        href: '/payments' },
  ]

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <div className="flex items-center gap-2 mt-1">
            {isLive ? (
              <>
                <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" /></span>
                <span className="text-xs text-emerald-600 font-medium">Live — Supabase connected</span>
              </>
            ) : <span className="text-xs text-gray-400">Connecting to Supabase…</span>}
            {lastUpdated && <span className="text-xs text-gray-400 hidden sm:block">· Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>
        <button onClick={() => void reload()} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
        </button>
      </motion.div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>}

      {/* Stats — 2 rows of 5 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <StatCard {...s} />
          </motion.div>
        ))}
      </div>

      {/* Team performance */}
      {!loading && (dashboard?.teamWiseRevenue?.length ?? 0) > 0 && (
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Team Performance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {dashboard!.teamWiseRevenue.slice(0, 8).map(team => (
              <div key={team.teamId} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{team.teamName}</p>
                {team.teamLeader && <p className="text-xs text-orange-600 mt-0.5">TL: {team.teamLeader}</p>}
                <p className="text-xl font-bold text-gray-900 dark:text-white mt-2">{formatCurrency(team.revenue)}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                  <span>{team.totalEnrollments} enrollments</span>
                  <span>{team.totalSales} sales</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick nav */}
      <div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Quick Access</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { label: 'Employees',     href: '/admin/employees',     emoji: '👥' },
            { label: 'Attendance',    href: '/admin/attendance',    emoji: '📅' },
            { label: 'Leaves',        href: '/admin/leaves',        emoji: '🌿' },
            { label: 'Sales',         href: '/sales',               emoji: '💰' },
            { label: 'Recruitment',   href: '/admin/recruitment',   emoji: '🎯' },
            { label: 'Payroll',       href: '/admin/payroll',       emoji: '💳' },
            { label: 'Documents',     href: '/admin/documents',     emoji: '📄' },
            { label: 'Performance',   href: '/admin/performance',   emoji: '📊' },
            { label: 'Messages',      href: '/admin/messages',      emoji: '💬' },
            { label: 'Announcements', href: '/admin/announcements', emoji: '📢' },
            { label: 'Leads',         href: '/leads',               emoji: '🔗' },
            { label: 'Settings',      href: '/settings',            emoji: '⚙️' },
          ].map(item => (
            <Link key={item.href} href={item.href}>
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 text-center hover:border-orange-300 hover:shadow-md transition-all cursor-pointer">
                <div className="text-2xl mb-1">{item.emoji}</div>
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{item.label}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
