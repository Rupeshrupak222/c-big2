'use client'

import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  DollarSign, Clock, Users, Target, UserCheck, ShoppingCart, RefreshCw,
  ChevronDown, ChevronUp,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

type TeamMember = {
  id: string
  name: string
  revenue: number
  sales: number
  students: number
}

type Team = {
  id: string
  teamName: string
  teamLeaderName: string
  revenue: number
  pending: number
  enrollments: number
  students: number
  members: TeamMember[]
}

type DashboardData = {
  totalRevenue: number
  pendingPayments: number
  totalStudents: number
  teamLeaders: number
  totalMembers: number
  totalEnrollments: number
  teams: Team[]
  teams: {
    id: string
    teamName: string
    teamLeaderName: string
    revenue: number
    pending: number
    enrollments: number
  }[]
}

function StatCard({ title, value, icon: Icon, color }: {
  title: string
  value: string | number
  icon: React.ElementType
  color: string
}) {
  const iconColor = color.includes('orange') ? 'text-orange-500'
    : color.includes('amber') ? 'text-amber-500'
    : color.includes('blue') ? 'text-blue-500'
    : color.includes('indigo') ? 'text-indigo-500'
    : color.includes('emerald') ? 'text-emerald-500'
    : color.includes('violet') ? 'text-violet-500'
    : 'text-gray-500'

  const iconBg = color.includes('orange') ? 'bg-orange-50'
    : color.includes('amber') ? 'bg-amber-50'
    : color.includes('blue') ? 'bg-blue-50'
    : color.includes('indigo') ? 'bg-indigo-50'
    : color.includes('emerald') ? 'bg-emerald-50'
    : color.includes('violet') ? 'bg-violet-50'
    : 'bg-gray-50'

  return (
    <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-all overflow-hidden">
      <div className={`absolute top-0 left-0 right-0 h-1 ${color}`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</p>
        <div className={`w-10 h-10 rounded-xl ${iconBg} dark:bg-gray-800 flex items-center justify-center`}>
          <Icon className={`w-5 h-5 ${iconColor}`} strokeWidth={1.8} />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  )
}

export default function ManagerDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [month, setMonth] = useState<string>('')
  const [expandedTeams, setExpandedTeams] = useState<Set<string>>(new Set())

  async function loadDashboard(selectedMonth?: string) {
    setLoading(true)
    setError('')
    try {
      const params = selectedMonth ? `?month=${selectedMonth}` : ''
      const res = await authFetch(`/manager/dashboard${params}`)
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load dashboard')
      setData({
        totalRevenue: json.summary?.totalRevenue ?? 0,
        pendingPayments: json.summary?.totalPending ?? 0,
        totalStudents: json.summary?.totalStudents ?? 0,
        teamLeaders: json.summary?.totalTeamLeaders ?? 0,
        totalMembers: json.summary?.totalMembers ?? 0,
        totalEnrollments: json.summary?.totalEnrollments ?? 0,
        teams: (json.teams ?? []).map((t: any) => ({
          id: t.id,
          teamName: t.teamName,
          teamLeaderName: t.teamLeaderName,
          revenue: t.revenue ?? 0,
          pending: t.pending ?? 0,
          enrollments: t.enrollments ?? 0,
          students: t.students ?? 0,
          members: (t.members ?? []).map((m: any) => ({
            id: m.id,
            name: m.name,
            revenue: m.revenue ?? 0,
            sales: m.sales ?? 0,
            students: m.students ?? 0,
          })),
        })),

  async function loadDashboard() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/manager/dashboard')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load dashboard')
      setData({
        totalRevenue: json.totalRevenue ?? json.data?.totalRevenue ?? 0,
        pendingPayments: json.pendingPayments ?? json.data?.pendingPayments ?? 0,
        totalStudents: json.totalStudents ?? json.data?.totalStudents ?? 0,
        teamLeaders: json.teamLeaders ?? json.data?.teamLeaders ?? 0,
        totalMembers: json.totalMembers ?? json.data?.totalMembers ?? 0,
        totalEnrollments: json.totalEnrollments ?? json.data?.totalEnrollments ?? 0,
        teams: json.teams ?? json.data?.teams ?? [],
      })
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDashboard(month || undefined) }, [month])

  function handleMonthChange(e: React.ChangeEvent<HTMLInputElement>) {
    setMonth(e.target.value)
  }

  function toggleTeamExpand(teamId: string) {
    setExpandedTeams(prev => {
      const next = new Set(prev)
      if (next.has(teamId)) next.delete(teamId)
      else next.add(teamId)
      return next
    })
  }
  useEffect(() => { loadDashboard() }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AdyapanLoader message="Loading dashboard" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={() => loadDashboard(month || undefined)} className="ml-3 text-orange-500 underline text-xs">Retry</button>

          <button onClick={loadDashboard} className="ml-3 text-orange-500 underline text-xs">Retry</button>
        </div>
      </div>
    )
  }

  const stats = [
    { title: 'Total Revenue', value: formatCurrency(data?.totalRevenue ?? 0), icon: DollarSign, color: 'bg-gradient-to-r from-emerald-400 to-emerald-500' },
    { title: 'Pending Payments', value: formatCurrency(data?.pendingPayments ?? 0), icon: Clock, color: 'bg-gradient-to-r from-amber-400 to-amber-500' },
    { title: 'Total Students', value: (data?.totalStudents ?? 0).toLocaleString(), icon: Users, color: 'bg-gradient-to-r from-blue-400 to-blue-500' },
    { title: 'Team Leaders', value: (data?.teamLeaders ?? 0).toLocaleString(), icon: Target, color: 'bg-gradient-to-r from-indigo-400 to-indigo-500' },
    { title: 'Total Members', value: (data?.totalMembers ?? 0).toLocaleString(), icon: UserCheck, color: 'bg-gradient-to-r from-violet-400 to-violet-500' },
    { title: 'Total Enrollments', value: (data?.totalEnrollments ?? 0).toLocaleString(), icon: ShoppingCart, color: 'bg-gradient-to-r from-orange-400 to-orange-500' },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manager Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Overview of team performance and revenue</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Month Filter */}
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={handleMonthChange}
              className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition-all"
              placeholder="Filter by month"
            />
            {month && (
              <button
                onClick={() => setMonth('')}
                className="px-2 py-2 text-xs text-gray-500 hover:text-orange-600 transition-colors"
                title="Clear filter"
              >
                ✕
              </button>
            )}
          </div>
          <button onClick={() => loadDashboard(month || undefined)} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
          </button>
        </div>
      </motion.div>

      {/* Month indicator */}
      {month && (
        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 border border-orange-200 rounded-xl text-sm text-orange-700">
          <span className="font-medium">Filtering:</span>
          <span>{new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
        </div>
      )}
        <button onClick={loadDashboard} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
        </button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <StatCard {...s} />
          </motion.div>
        ))}
      </div>

      {/* Team Revenue Breakdown */}
      {data?.teams && data.teams.length > 0 && (
        <div>
          <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Team Revenue Breakdown</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {data.teams.map((team, i) => {
              const isExpanded = expandedTeams.has(team.id)
              return (
                <motion.div
                  key={team.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + i * 0.04 }}
                  className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden hover:shadow-md transition-all"
                >
                  <div className="p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{team.teamName}</p>
                        <p className="text-xs text-orange-600 mt-0.5">TL: {team.teamLeaderName}</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center flex-shrink-0">
                        <Users className="w-4 h-4 text-orange-500" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Revenue</span>
                        <span className="text-sm font-bold text-emerald-600">{formatCurrency(team.revenue)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Pending</span>
                        <span className="text-sm font-bold text-amber-600">{formatCurrency(team.pending)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Enrollments</span>
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{team.enrollments}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Students</span>
                        <span className="text-sm font-bold text-blue-600">{team.students}</span>
                      </div>
                    </div>
                  </div>

                  {/* Member Revenue Section */}
                  {team.members && team.members.length > 0 && (
                    <>
                      <button
                        onClick={() => toggleTeamExpand(team.id)}
                        className="w-full flex items-center justify-center gap-2 py-2.5 border-t border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500 hover:text-orange-600 hover:bg-orange-50/50 transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {isExpanded ? 'Hide Members' : `${team.members.length} Member${team.members.length !== 1 ? 's' : ''}`}
                      </button>

                      {isExpanded && (
                        <div className="border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30">
                          <div className="px-4 py-2">
                            <div className="grid grid-cols-4 gap-1 text-[10px] font-bold text-gray-400 uppercase tracking-wide px-1 py-1.5">
                              <span className="col-span-1">Name</span>
                              <span className="text-right">Revenue</span>
                              <span className="text-right">Sales</span>
                              <span className="text-right">Students</span>
                            </div>
                            {team.members.map((member) => (
                              <div key={member.id} className="grid grid-cols-4 gap-1 items-center px-1 py-2 border-t border-gray-100 dark:border-gray-700">
                                <span className="text-xs font-medium text-gray-800 dark:text-gray-200 truncate col-span-1">{member.name}</span>
                                <span className="text-xs font-semibold text-emerald-600 text-right">{formatCurrency(member.revenue)}</span>
                                <span className="text-xs font-semibold text-indigo-600 text-right">{member.sales}</span>
                                <span className="text-xs font-semibold text-blue-600 text-right">{member.students}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )
            })}

            {data.teams.map((team, i) => (
              <motion.div
                key={team.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.04 }}
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{team.teamName}</p>
                    <p className="text-xs text-orange-600 mt-0.5">TL: {team.teamLeaderName}</p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4 text-orange-500" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Revenue</span>
                    <span className="text-sm font-bold text-emerald-600">{formatCurrency(team.revenue)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Pending</span>
                    <span className="text-sm font-bold text-amber-600">{formatCurrency(team.pending)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Enrollments</span>
                    <span className="text-sm font-bold text-gray-900 dark:text-white">{team.enrollments}</span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {data?.teams && data.teams.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500">No team data available yet.</p>
        </div>
      )}
    </div>
  )
}
