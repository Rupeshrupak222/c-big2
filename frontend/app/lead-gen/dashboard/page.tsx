'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Target, Users, Zap, Award, Copy, Check, Search, Calendar,
  RefreshCw, Phone, Mail, Building2, UserCheck, ArrowRight,
  ExternalLink, Sparkles, TrendingUp, AlertCircle, Share2
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { cn } from '@/lib/utils'
import { createLeadSocket } from '@/lib/socket-client'

interface LeadGenMemberStats {
  name: string
  employeeId: string
  email: string
  teamLeader: string
  todayCount: number
  monthCount: number
  totalCount: number
  dailyTarget: number
  targetPercent: number
  performanceStatus: 'EXCEEDED' | 'ON_TRACK' | 'IN_PROGRESS' | 'PENDING'
}

interface LeadItem {
  id: string
  name: string
  mobile: string
  email: string | null
  collegeName?: string | null
  branchDepartment?: string | null
  yearOfStudy?: string | null
  courseInterested?: { id: string; name: string } | null
  status: string
  source: string
  referralCode?: string | null
  leadGen?: {
    name: string
    code: string
    teamLeader?: string
  } | null
  createdAt: string
}

interface DashboardData {
  success: boolean
  teamLeader: {
    name: string
    employeeId: string
    email: string
    teamName: string
  }
  summary: {
    totalLeads: number
    todayLeads: number
    monthLeads: number
    teamDailyTarget: number
    overallTargetPercent: number
    activeMembersCount: number
    totalMembersCount: number
  }
  members: LeadGenMemberStats[]
  recentLeads: LeadItem[]
  isIndividualEmployee: boolean
  currentEmployeeId: string | null
}

const GOOGLE_FORM_BASE_URL = 'https://docs.google.com/forms/d/e/1prwkUy-_VynK1HTDf-XSTNBYCjJJnucAqhe_6eY0Nsk/viewform'

export default function LeadGenDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [isLiveConnected, setIsLiveConnected] = useState(false)

  // Fetch Dashboard data
  async function loadDashboard() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/lead-gen/dashboard')
      const json = await res.json()
      if (json.success) {
        setData(json)
      } else {
        setError(json.message || 'Failed to load dashboard data')
      }
    } catch (err: any) {
      console.error('Failed to load lead-gen dashboard:', err)
      setError('Could not connect to CRM backend')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  // Socket.IO real-time lead updates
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

      socket.on('NEW_LEAD', (newLead: LeadItem) => {
        // If the new lead has an attributed lead gen member, update counts live
        setData(prev => {
          if (!prev) return prev
          const refCode = (newLead.referralCode || newLead.leadGen?.code || '').toUpperCase().trim()

          const alreadyInRecent = prev.recentLeads.some(l => l.id === newLead.id)
          const updatedRecent = alreadyInRecent
            ? prev.recentLeads
            : [newLead, ...prev.recentLeads].slice(0, 30)

          const updatedMembers = prev.members.map(m => {
            if (refCode && (m.employeeId === refCode || m.employeeId.includes(refCode))) {
              const newToday = m.todayCount + (alreadyInRecent ? 0 : 1)
              const newTotal = m.totalCount + (alreadyInRecent ? 0 : 1)
              const newTargetPct = Math.min(100, Math.round((newToday / m.dailyTarget) * 100))
              return {
                ...m,
                todayCount: newToday,
                totalCount: newTotal,
                targetPercent: newTargetPct,
                performanceStatus: newToday >= m.dailyTarget ? 'EXCEEDED' : newToday >= 25 ? 'ON_TRACK' : 'IN_PROGRESS' as const,
              }
            }
            return m
          })

          const isTeamLeadAttributed = Boolean(refCode)

          return {
            ...prev,
            summary: {
              ...prev.summary,
              totalLeads: prev.summary.totalLeads + (isTeamLeadAttributed && !alreadyInRecent ? 1 : 0),
              todayLeads: prev.summary.todayLeads + (isTeamLeadAttributed && !alreadyInRecent ? 1 : 0),
              overallTargetPercent: Math.min(100, Math.round(((prev.summary.todayLeads + (isTeamLeadAttributed && !alreadyInRecent ? 1 : 0)) / prev.summary.teamDailyTarget) * 100)),
            },
            members: updatedMembers,
            recentLeads: updatedRecent,
          }
        })
      })
    } catch (err) {
      console.warn('[Socket.IO] Real-time setup skipped:', err)
    }

    return () => {
      if (socket) socket.disconnect()
    }
  }, [])

  function handleCopyShareLink(employeeId: string) {
    const link = `${GOOGLE_FORM_BASE_URL}?usp=pp_url&entry.counselor=${employeeId}`
    navigator.clipboard.writeText(link)
    setCopiedCode(employeeId)
    setTimeout(() => setCopiedCode(null), 2500)
  }

  // Filtered recent leads
  const filteredRecentLeads = useMemo(() => {
    if (!data?.recentLeads) return []
    return data.recentLeads.filter(lead => {
      if (selectedMemberFilter !== 'all') {
        const leadCode = (lead.referralCode || lead.leadGen?.code || '').toUpperCase()
        if (!leadCode.includes(selectedMemberFilter.toUpperCase())) return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const name = (lead.name || '').toLowerCase()
        const mobile = (lead.mobile || '').toLowerCase()
        const college = (lead.collegeName || '').toLowerCase()
        const emp = (lead.leadGen?.name || lead.referralCode || '').toLowerCase()
        return name.includes(q) || mobile.includes(q) || college.includes(q) || emp.includes(q)
      }
      return true
    })
  }, [data?.recentLeads, selectedMemberFilter, searchQuery])

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-16">
        <AdyapanLoader message="Loading Lead Gen Dashboard..." />
      </div>
    )
  }

  const summary = data?.summary || {
    totalLeads: 0,
    todayLeads: 0,
    monthLeads: 0,
    teamDailyTarget: 550,
    overallTargetPercent: 0,
    activeMembersCount: 0,
    totalMembersCount: 11,
  }

  const teamLeader = data?.teamLeader || {
    name: 'Hemant Raj',
    employeeId: 'ADP1499',
    email: 'Hemantsingh7004@gmail.com',
    teamName: 'Team Hemant',
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-600 font-bold">
              <Zap className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Lead Generation Dashboard</h1>
                {isLiveConnected && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Team Leader: <strong className="text-gray-800 dark:text-gray-200">{teamLeader.name} ({teamLeader.employeeId})</strong> • 11 Lead Gen Specialists
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => loadDashboard()}
            variant="outline"
            size="sm"
            className="gap-2 rounded-xl border-gray-200 dark:border-gray-800"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>

          <Link href="/lead-gen/leads">
            <Button
              size="sm"
              className="gap-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-sm shadow-purple-500/20"
            >
              <Target className="w-4 h-4" />
              View All Leads
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Leads Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">Today's Leads</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/40 flex items-center justify-center">
              <Zap className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{summary.todayLeads}</span>
            <span className="text-xs text-gray-400">leads today</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
            <span>Daily Team Target: {summary.teamDailyTarget}</span>
            <span className="font-semibold text-purple-600">{summary.overallTargetPercent}%</span>
          </div>
          <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
            <div
              className="bg-purple-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${summary.overallTargetPercent}%` }}
            />
          </div>
        </div>

        {/* Total Leads Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Total Team Leads</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center">
              <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{summary.totalLeads}</span>
            <span className="text-xs text-gray-400">all-time</span>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            This Month: <strong className="text-gray-900 dark:text-white font-semibold">{summary.monthLeads}</strong> leads
          </p>
        </div>

        {/* Daily Team Target Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Target Benchmark</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 flex items-center justify-center">
              <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">50</span>
            <span className="text-xs text-gray-400">leads / employee / day</span>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Monthly Target: <strong className="text-gray-900 dark:text-white font-semibold">1,500</strong> per person
          </p>
        </div>

        {/* Active Members Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Team Activity</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/40 flex items-center justify-center">
              <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">
              {summary.activeMembersCount} / {summary.totalMembersCount}
            </span>
            <span className="text-xs text-gray-400">active today</span>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Supervised by <strong className="text-gray-900 dark:text-white font-semibold">{teamLeader.name}</strong>
          </p>
        </div>
      </div>

      {/* Main Section: Employee Performance Table (Team Leader View) */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Lead Gen Employee Performance Table</h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                11 Members
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Live breakdown of leads generated by each team member with employee IDs and daily target tracking.
            </p>
          </div>

          {copiedCode && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              Copied Google Form link for {copiedCode}!
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-12 text-center">#</th>
                <th className="py-3 px-4">Employee Name</th>
                <th className="py-3 px-4">Employee ID</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4 text-center">Today's Leads</th>
                <th className="py-3 px-4">Daily Target (50)</th>
                <th className="py-3 px-4 text-center">Total Leads</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Pre-filled Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-medium">
              {(data?.members || []).map((member, index) => {
                const isSelected = selectedMemberFilter === member.employeeId
                const isTopPerformer = index === 0 && member.todayCount > 0

                return (
                  <tr
                    key={member.employeeId}
                    className={cn(
                      'hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors',
                      isSelected && 'bg-purple-50/40 dark:bg-purple-950/20'
                    )}
                  >
                    <td className="py-3 px-4 text-center text-gray-400 font-bold">
                      {isTopPerformer ? '🥇' : index + 1}
                    </td>

                    {/* Employee Name */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 flex items-center justify-center font-bold text-xs">
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white">{member.name}</p>
                          <span className="text-[10px] text-gray-400">Team Hemant</span>
                        </div>
                      </div>
                    </td>

                    {/* Employee ID (ADP Code) */}
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-xs bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-700">
                        {member.employeeId}
                      </span>
                    </td>

                    {/* Email */}
                    <td className="py-3 px-4 text-gray-500">
                      <span className="truncate max-w-[170px] block">{member.email}</span>
                    </td>

                    {/* Today's Leads */}
                    <td className="py-3 px-4 text-center">
                      <span className={cn(
                        'text-base font-extrabold',
                        member.todayCount >= 50 ? 'text-emerald-600' : member.todayCount > 0 ? 'text-purple-600' : 'text-gray-400'
                      )}>
                        {member.todayCount}
                      </span>
                    </td>

                    {/* Daily Target Bar */}
                    <td className="py-3 px-4 w-44">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-gray-500">
                          <span>{member.todayCount} / 50</span>
                          <span className="font-bold text-purple-600">{member.targetPercent}%</span>
                        </div>
                        <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-300',
                              member.todayCount >= 50 ? 'bg-emerald-500' : 'bg-purple-600'
                            )}
                            style={{ width: `${member.targetPercent}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Total Leads */}
                    <td className="py-3 px-4 text-center font-bold text-gray-700 dark:text-gray-300">
                      {member.totalCount}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      {member.performanceStatus === 'EXCEEDED' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          🎯 Target Met
                        </span>
                      ) : member.performanceStatus === 'ON_TRACK' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          🚀 On Track
                        </span>
                      ) : member.performanceStatus === 'IN_PROGRESS' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          ⏳ In Progress
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200">
                          Pending
                        </span>
                      )}
                    </td>

                    {/* Action: Copy Pre-filled Link */}
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleCopyShareLink(member.employeeId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-900/30 dark:text-purple-300 transition-colors"
                        title="Copy pre-filled Google Form link with this employee code"
                      >
                        <Copy className="w-3 h-3" />
                        Copy Link
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Recent Incoming Leads Feed */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-white">Recent Incoming Leads Feed</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Live responses submitted by students across all 11 Lead Gen share links.
            </p>
          </div>

          {/* Search & Member Filter */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search student, college, employee..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <select
              value={selectedMemberFilter}
              onChange={e => setSelectedMemberFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
            >
              <option value="all">All Employees (11)</option>
              {(data?.members || []).map(m => (
                <option key={m.employeeId} value={m.employeeId}>
                  {m.name} ({m.employeeId})
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredRecentLeads.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Target className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-semibold">No recent leads match your search</p>
            <p className="text-xs text-gray-500 mt-0.5">Student submissions will appear here live when received.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Mobile</th>
                  <th className="py-2.5 px-3">College & Branch</th>
                  <th className="py-2.5 px-3">Course</th>
                  <th className="py-2.5 px-3">Generated By (Lead Gen)</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Submitted Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-medium">
                {filteredRecentLeads.map(lead => (
                  <tr key={lead.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-gray-900 dark:text-white">{lead.name || 'Anonymous Student'}</div>
                      {lead.email && <div className="text-[10px] text-gray-400">{lead.email}</div>}
                    </td>

                    <td className="py-2.5 px-3 font-mono text-gray-700 dark:text-gray-300">
                      {lead.mobile || '—'}
                    </td>

                    <td className="py-2.5 px-3 text-gray-600 dark:text-gray-400">
                      <div className="truncate max-w-[180px]">{lead.collegeName || '—'}</div>
                      {lead.branchDepartment && <div className="text-[10px] text-gray-400">{lead.branchDepartment}</div>}
                    </td>

                    <td className="py-2.5 px-3 text-gray-700 dark:text-gray-300 font-medium">
                      {lead.courseInterested?.name || 'General Inquiry'}
                    </td>

                    {/* Attributed Lead Gen Employee */}
                    <td className="py-2.5 px-3">
                      {lead.referralCode ? (
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300">
                          <UserCheck className="w-3 h-3 text-purple-600" />
                          <span>{lead.leadGen?.name || lead.referralCode}</span>
                          <span className="text-[9px] font-mono font-bold opacity-70">({lead.leadGen?.code || lead.referralCode})</span>
                        </div>
                      ) : (
                        <span className="text-gray-400 text-[10px]">Direct Web</span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                        {lead.status || 'NEW'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right text-[11px] text-gray-400">
                      {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
