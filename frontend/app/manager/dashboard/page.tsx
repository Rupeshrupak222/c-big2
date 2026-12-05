'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DollarSign, Clock, Users, Target, UserCheck, ShoppingCart, RefreshCw,
  ChevronDown, ChevronUp, ArrowRight, Sparkles
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { createLeadSocket } from '@/lib/socket-client'
import { SalesRecordsPanel } from '@/components/sales/sales-records-panel'

type RecentLead = {
  id: string
  name: string
  mobile: string
  email: string | null
  source: string
  status: string
  collegeName?: string | null
  referralCode?: string | null
  leadGen?: {
    name: string
    code: string
    email?: string | null
    teamLeader?: string | null
  } | null
  createdAt: string
  courseInterested?: { id: string; name: string } | null
  assignedTo?: { id: string; name: string } | null
  team?: { id: string; name: string } | null
}

type LeadsSummary = {
  total: number
  unassigned: number
  googleForms: number
  recent: RecentLead[]
}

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
  leadsSummary: LeadsSummary
  teams: Team[]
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
  const [isLiveConnected, setIsLiveConnected] = useState(false)
  const [liveToast, setLiveToast] = useState('')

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
        leadsSummary: json.leadsSummary ?? {
          total: 0,
          unassigned: 0,
          googleForms: 0,
          recent: [],
        },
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
      })
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadDashboard(month || undefined) }, [month])

  // Real-time Socket.IO connection for live lead stream
  useEffect(() => {
    let socket: any = null
    try {
      socket = createLeadSocket()
      socket.on('connect', () => {
        setIsLiveConnected(true)
      })
      socket.on('disconnect', () => {
        setIsLiveConnected(false)
      })
      socket.on('NEW_LEAD', (newLead: any) => {
        setData(prev => {
          if (!prev) return prev
          const isGoogleForm = newLead.source === 'google_form'
          const alreadyInRecent = prev.leadsSummary.recent.some(l => l.id === newLead.id)
          const updatedRecent = alreadyInRecent
            ? prev.leadsSummary.recent
            : [newLead, ...prev.leadsSummary.recent].slice(0, 6)

          return {
            ...prev,
            leadsSummary: {
              ...prev.leadsSummary,
              total: prev.leadsSummary.total + (alreadyInRecent ? 0 : 1),
              unassigned: prev.leadsSummary.unassigned + (newLead.assignedTo || newLead.team || alreadyInRecent ? 0 : 1),
              googleForms: prev.leadsSummary.googleForms + (isGoogleForm && !alreadyInRecent ? 1 : 0),
              recent: updatedRecent,
            },
          }
        })
        const studentName = newLead.name || 'New Student'
        const phone = newLead.mobile ? ` (${newLead.mobile})` : ''
        setLiveToast(`🔔 New Lead: ${studentName}${phone}`)
        setTimeout(() => setLiveToast(prev => prev.includes(studentName) ? '' : prev), 6000)
      })
    } catch (e) {
      console.error('[Dashboard Socket Error]:', e)
    }
    return () => {
      if (socket) socket.disconnect()
    }
  }, [])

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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manager Dashboard</h1>
            {isLiveConnected && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Stream
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">Overview of incoming leads, team performance and revenue</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Quick link to Intern Pool */}
          <Link
            href="/manager/intern-pool"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white dark:bg-gray-800 hover:bg-orange-50 dark:hover:bg-orange-950/30 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60 rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <UserCheck className="w-4 h-4" />
            Intern Pool &rarr;
          </Link>

          {/* Quick link to Leads Hub */}
          <Link
            href="/manager/leads"
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-orange-500/20"
          >
            <Target className="w-4 h-4" />
            Manager Leads Hub &rarr;
          </Link>

          {/* Month Filter */}
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={handleMonthChange}
              className="px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-400 transition-all"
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
          <button onClick={() => loadDashboard(month || undefined)} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh
          </button>
        </div>
      </motion.div>

      {/* Live Toast Notice */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-400 text-sm font-semibold flex items-center justify-between shadow-sm"
          >
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span>{liveToast}</span>
            </div>
            <Link href="/manager/leads" className="text-xs text-emerald-700 hover:underline font-bold">View in Leads Hub &rarr;</Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── LEADS OVERVIEW CARDS (NEW) ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Unassigned Pool Card */}
        <div className="bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-5 text-white shadow-lg shadow-orange-500/20 relative overflow-hidden">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-bold text-orange-100 tracking-wider">Unassigned Leads Pool</p>
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
              <Target className="w-4 h-4 text-white" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold">{data?.leadsSummary?.unassigned ?? 0}</span>
            <Link href="/manager/leads" className="px-3 py-1.5 bg-white text-orange-600 rounded-xl text-xs font-bold hover:bg-orange-50 transition-all shadow-sm">
              Distribute to TLs &rarr;
            </Link>
          </div>
          <p className="text-[11px] text-orange-100 mt-2">Student enquiries ready for team allocation</p>
        </div>

        {/* Google Forms Live Ingestion Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-bold text-gray-500 dark:text-gray-400 tracking-wider">Google Form Leads</p>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Ingestion
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{data?.leadsSummary?.googleForms ?? 0}</span>
            <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">Automated</span>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">Captured automatically via Google Form trigger</p>
        </div>

        {/* Total Leads Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase font-bold text-gray-500 dark:text-gray-400 tracking-wider">Total Leads Enquiries</p>
            <Link href="/manager/leads" className="text-xs text-orange-600 font-bold hover:underline flex items-center gap-1">
              Open Hub <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{data?.leadsSummary?.total ?? 0}</span>
            <span className="text-xs text-blue-600 font-semibold bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full">All Sources</span>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">Total student responses across CRM pipeline</p>
        </div>
      </div>

      {/* ── RECENT INCOMING LEADS TABLE (NEW) ──────────────────────────────── */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500 font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Recent Incoming Student Leads</h2>
              <p className="text-xs text-gray-500">Live responses captured directly from Google Forms</p>
            </div>
          </div>
          <Link
            href="/manager/leads"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400 hover:bg-orange-100 transition-colors"
          >
            View All in Leads Hub <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {data?.leadsSummary?.recent && data.leadsSummary.recent.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50/70 dark:bg-gray-800/50 text-[11px] font-bold text-gray-500 uppercase tracking-wider border-y border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3">Course / College</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">Assignment</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-medium">
                {data.leadsSummary.recent.map((lead) => {
                  const isUnassigned = !lead.team && !lead.assignedTo
                  return (
                    <tr key={lead.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-gray-900 dark:text-white">{lead.name || 'Anonymous'}</div>
                        {lead.email && <div className="text-[11px] text-gray-400">{lead.email}</div>}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-gray-700 dark:text-gray-300">
                        {lead.mobile || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-gray-600 dark:text-gray-400">
                        <div className="truncate max-w-[200px]">{lead.courseInterested?.name || lead.collegeName || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            {lead.source === 'google_form' ? 'Google Forms' : lead.source}
                          </span>
                          {lead.referralCode && (
                            <div className="text-[10px] font-medium text-blue-600 dark:text-blue-400 truncate max-w-[130px]" title={lead.leadGen?.name || lead.referralCode}>
                              👤 {lead.leadGen?.name ? `${lead.leadGen.name.split(' ')[0]} (${lead.leadGen.code})` : lead.referralCode}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {isUnassigned ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400">
                            Unassigned
                          </span>
                        ) : (
                          <span className="text-[11px] text-gray-700 dark:text-gray-300 font-medium">
                            {lead.team?.name || lead.assignedTo?.name || 'Assigned'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-gray-400">
                        {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Link
                          href="/manager/leads"
                          className="text-xs font-semibold text-orange-600 hover:text-orange-700 hover:underline"
                        >
                          {isUnassigned ? 'Assign TL →' : 'Details →'}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-gray-400">
            No incoming leads recorded yet.
          </div>
        )}
      </div>

      {/* Month indicator */}
      {month && (
        <div className="flex items-center gap-2 px-3 py-2 bg-orange-50 border border-orange-200 rounded-xl text-sm text-orange-700">
          <span className="font-medium">Filtering:</span>
          <span>{new Date(month + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
        </div>
      )}

      {/* Financial & Team Stats */}
      <div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Revenue & Team Overview</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {stats.map((s, i) => (
            <motion.div key={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <StatCard {...s} />
            </motion.div>
          ))}
        </div>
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
          </div>
        </div>
      )}

      {data?.teams && data.teams.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500">No team data available yet.</p>
        </div>
      )}

      <SalesRecordsPanel
        title="Recent Team Sales"
        subtitle="Edit or cancel pending sales across your teams before payment verification."
        month={month || undefined}
        limit={10}
        onMutated={() => loadDashboard(month || undefined)}
        viewAllHref="/manager/sales"
      />
    </div>
  )
}
