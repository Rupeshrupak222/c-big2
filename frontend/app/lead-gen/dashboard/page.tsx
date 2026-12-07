'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Target, Users, Zap, Award, Copy, Check, Search, Calendar, Clock,
  RefreshCw, Phone, Mail, Building2, UserCheck, ArrowRight,
  ExternalLink, Sparkles, TrendingUp, AlertCircle, Share2, Trophy, FileEdit,
} from 'lucide-react'
import { authFetch, getVerifiedAuth } from '@/lib/auth'
import { getProfile } from '@/lib/profile-store'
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
  counselorCode?: string | null
  leadGen?: {
    name: string
    code: string
    teamLeader?: string
  } | null
  createdAt: string
}

interface CurrentEmployeeInfo {
  name: string
  employeeId: string
  email: string
  teamLeader: string
  teamLeaderCode: string
  stats: {
    todayCount: number
    monthCount: number
    totalCount: number
    dailyTarget: number
    monthlyTarget?: number
    remainingToday: number
    targetPercent: number
  }
}

interface LeadGenConfig {
  googleFormUrl?: string
  referralEntryParam?: string
  dailyTarget?: number
  monthlyTarget?: number
  onTrackThreshold?: number
}

interface DashboardData {
  success: boolean
  config?: LeadGenConfig
  teamLeader?: {
    name: string
    employeeId: string
    email: string
    teamName: string
    stats?: {
      todayCount: number
      monthCount: number
      totalCount: number
    }
  } | null
  summary: {
    totalLeads: number
    todayLeads: number
    monthLeads: number
    directFormLeads?: number
    teamDailyTarget: number
    overallTargetPercent: number
    activeMembersCount: number
    totalMembersCount: number
  }
  members: LeadGenMemberStats[]
  recentLeads: LeadItem[]
  isIndividualEmployee: boolean
  currentEmployee?: CurrentEmployeeInfo | null
  myRecentLeads?: LeadItem[]
}

function buildLeadCaptureUrl(employeeId: string) {
  if (typeof window === 'undefined') return ''
  const origin = window.location.origin
  const trimmed = String(employeeId || '').trim()
  return trimmed ? `${origin}/lead-form/${encodeURIComponent(trimmed)}` : `${origin}/lead-form`
}

function getLeadAttrCode(lead: Pick<LeadItem, 'counselorCode' | 'referralCode' | 'source' | 'leadGen'>) {
  return (
    lead.counselorCode ||
    lead.leadGen?.code ||
    (lead.source !== 'crm_lead_form' ? lead.referralCode : null) ||
    ''
  ).trim()
}

export default function LeadGenDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMemberFilter, setSelectedMemberFilter] = useState('all')
  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const [isLiveConnected, setIsLiveConnected] = useState(false)
  const [liveLeadNotice, setLiveLeadNotice] = useState<string | null>(null)
  const [internStatus, setInternStatus] = useState<{
    isTemporary: boolean
    internCode?: string
    internName?: string
    collegeName?: string
    accessExpiresAt?: string
    formattedRemaining?: string
  } | null>(null)

  // Fetch Dashboard data
  async function loadDashboard(overrideEmployee?: string) {
    setLoading(true)
    setError('')
    try {
      let empParam = overrideEmployee || ''
      if (!empParam && typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search)
        empParam = urlParams.get('employee') || urlParams.get('emp') || ''
      }

      if (!empParam) {
        const profile = getProfile()
        if (profile?.employeeId || profile?.internCode) {
          empParam = profile.employeeId || profile.internCode || ''
        } else if (profile?.email) {
          empParam = profile.email
        }
      }

      if (!empParam) {
        try {
          const auth = await getVerifiedAuth()
          if (auth?.user?.employeeId || auth?.user?.internCode) empParam = auth.user.employeeId || auth.user.internCode
          else if (auth?.user?.email) empParam = auth.user.email
        } catch {}
      }

      const q = empParam ? `?employee=${encodeURIComponent(empParam)}` : ''
      const res = await authFetch(`/lead-gen/dashboard${q}`)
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
    authFetch('/me/access-status')
      .then(res => res.json())
      .then(resData => {
        if (resData?.isTemporary && !resData?.isExpired) {
          setInternStatus(resData)
        }
      })
      .catch(() => {})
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
          const refCode = getLeadAttrCode(newLead).toUpperCase()

          const alreadyInRecent = prev.recentLeads.some(l => l.id === newLead.id)
          const updatedRecent = alreadyInRecent
            ? prev.recentLeads
            : [newLead, ...prev.recentLeads].slice(0, 30)

          const updatedMembers = prev.members.map(m => {
            if (refCode && (m.employeeId === refCode || m.employeeId.includes(refCode))) {
              const newToday = m.todayCount + (alreadyInRecent ? 0 : 1)
              const newTotal = m.totalCount + (alreadyInRecent ? 0 : 1)
              const newTargetPct = m.dailyTarget > 0 ? Math.min(100, Math.round((newToday / m.dailyTarget) * 100)) : 0
              const memberOnTrack = m.dailyTarget > 0 ? Math.ceil(m.dailyTarget / 2) : 0
              return {
                ...m,
                todayCount: newToday,
                totalCount: newTotal,
                targetPercent: newTargetPct,
                performanceStatus: ((m.dailyTarget > 0 && newToday >= m.dailyTarget) ? 'EXCEEDED' : (memberOnTrack > 0 && newToday >= memberOnTrack) ? 'ON_TRACK' : 'IN_PROGRESS') as LeadGenMemberStats['performanceStatus'],
              }
            }
            return m
          })

          const isNewLead = !alreadyInRecent && (Boolean(refCode) || newLead.source === 'google_form' || newLead.source === 'crm_lead_form')

          // Update personal stats for individual employee view
          let updatedCurrentEmployee = prev.currentEmployee
          let updatedMyRecentLeads = prev.myRecentLeads || []

          if (prev.isIndividualEmployee && prev.currentEmployee) {
            const myEmpCode = prev.currentEmployee.employeeId.toUpperCase()
            const isMyLead = refCode && (myEmpCode === refCode || myEmpCode.includes(refCode) || refCode.includes(myEmpCode))
            if (isMyLead) {
              const alreadyInMyRecent = updatedMyRecentLeads.some(l => l.id === newLead.id)
              if (!alreadyInMyRecent) {
                setLiveLeadNotice(`New lead received! ${newLead.name || 'Student'}${newLead.courseInterested?.name ? ` (${newLead.courseInterested.name})` : ''} submitted via your link.`)
                updatedMyRecentLeads = [newLead, ...updatedMyRecentLeads].slice(0, 50)
                const currentToday = prev.currentEmployee.stats.todayCount + 1
                const currentTotal = prev.currentEmployee.stats.totalCount + 1
                const currentMonth = prev.currentEmployee.stats.monthCount + 1
                updatedCurrentEmployee = {
                  ...prev.currentEmployee,
                  stats: {
                    ...prev.currentEmployee.stats,
                    todayCount: currentToday,
                    monthCount: currentMonth,
                    totalCount: currentTotal,
                    remainingToday: Math.max(0, prev.currentEmployee.stats.dailyTarget - currentToday),
                    targetPercent: Math.min(100, Math.round((currentToday / prev.currentEmployee.stats.dailyTarget) * 100)),
                  },
                }
              }
            }
          } else if (isNewLead) {
            setLiveLeadNotice(`New lead captured: ${newLead.name || 'Student'}${newLead.leadGen?.name ? ` via ${newLead.leadGen.name}` : ' (Direct Google Form)'}.`)
          }

          return {
            ...prev,
            summary: {
              ...prev.summary,
              totalLeads: prev.summary.totalLeads + (isNewLead ? 1 : 0),
              todayLeads: prev.summary.todayLeads + (isNewLead ? 1 : 0),
              overallTargetPercent: prev.summary.teamDailyTarget > 0
                ? Math.min(100, Math.round(((prev.summary.todayLeads + (isNewLead ? 1 : 0)) / prev.summary.teamDailyTarget) * 100))
                : 0,
            },
            members: updatedMembers,
            recentLeads: updatedRecent,
            currentEmployee: updatedCurrentEmployee,
            myRecentLeads: updatedMyRecentLeads,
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

  const dailyTarget = data?.config?.dailyTarget ?? 0
  const monthlyTarget = data?.config?.monthlyTarget ?? 0

  function handleCopyShareLink(employeeId: string) {
    const link = buildLeadCaptureUrl(employeeId)
    if (!link) return
    navigator.clipboard.writeText(link)
    setCopiedCode(employeeId)
    setTimeout(() => setCopiedCode(null), 2500)
  }

  // Filtered recent leads
  const filteredRecentLeads = useMemo(() => {
    if (!data?.recentLeads) return []
    return data.recentLeads.filter(lead => {
      const leadCode = getLeadAttrCode(lead).toUpperCase()
      if (selectedMemberFilter === '__direct__') {
        if (leadCode || lead.leadGen) return false
      } else if (selectedMemberFilter !== 'all') {
        if (!leadCode.includes(selectedMemberFilter.toUpperCase())) return false
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const name = (lead.name || '').toLowerCase()
        const mobile = (lead.mobile || '').toLowerCase()
        const college = (lead.collegeName || '').toLowerCase()
        const emp = (lead.leadGen?.name || leadCode || '').toLowerCase()
        return name.includes(q) || mobile.includes(q) || college.includes(q) || emp.includes(q)
      }
      return true
    })
  }, [data?.recentLeads, selectedMemberFilter, searchQuery])

  // Filtered leads for individual employee view
  const myFilteredLeads = useMemo(() => {
    const list = data?.myRecentLeads || []
    if (!searchQuery.trim()) return list
    const q = searchQuery.toLowerCase()
    return list.filter(l =>
      (l.name || '').toLowerCase().includes(q) ||
      (l.mobile || '').toLowerCase().includes(q) ||
      (l.collegeName || '').toLowerCase().includes(q) ||
      (l.courseInterested?.name || '').toLowerCase().includes(q)
    )
  }, [data?.myRecentLeads, searchQuery])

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
    teamDailyTarget: 0,
    overallTargetPercent: 0,
    activeMembersCount: 0,
    totalMembersCount: 0,
  }

  const teamLeader = data?.teamLeader || null

  const currentEmp = data?.currentEmployee
  const isIndividual = Boolean(data?.isIndividualEmployee && currentEmp)

  // ══════════════════════════════════════════════════════════════════════════
  // 1. INDIVIDUAL LEAD GEN EMPLOYEE WORKSPACE
  // ══════════════════════════════════════════════════════════════════════════
  if (isIndividual && currentEmp) {
    const empStats = currentEmp.stats
    const empDailyTarget = empStats.dailyTarget || dailyTarget
    const empMonthlyTarget = empStats.monthlyTarget || monthlyTarget
    const formUrl = buildLeadCaptureUrl(currentEmp.employeeId)

    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {internStatus && internStatus.isTemporary && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-purple-600 via-indigo-600 to-violet-600 text-white shadow-lg shadow-purple-500/20"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center flex-shrink-0">
                  <Clock className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm tracking-wide">TEMPORARY LEAD GEN INTERN</span>
                    <span className="font-mono text-xs bg-black/25 px-2 py-0.5 rounded-md font-semibold">
                      {internStatus.internCode}
                    </span>
                  </div>
                  <p className="text-xs text-purple-100 mt-0.5">
                    Welcome {internStatus.internName || 'Intern'} {internStatus.collegeName ? `(${internStatus.collegeName})` : ''} • Your 17-day assignment is active.
                  </p>
                  {internStatus.accessExpiresAt && (
                    <p className="text-[11px] text-purple-200 mt-1">
                      Valid until: {new Date(internStatus.accessExpiresAt).toLocaleDateString()} {new Date(internStatus.accessExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 self-start md:self-auto">
                <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-xl text-center border border-white/20">
                  <span className="block text-[10px] uppercase tracking-wider text-purple-100 font-semibold">Time Remaining</span>
                  <span className="text-base sm:text-lg font-black font-mono tracking-tight text-white">
                    {internStatus.formattedRemaining}
                  </span>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        {liveLeadNotice && (
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
            <span>{liveLeadNotice}</span>
            <button onClick={() => setLiveLeadNotice(null)} className="text-emerald-600 hover:underline ml-3">Dismiss</button>
          </div>
        )}
        {/* Employee Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/20 font-bold">
              <Sparkles className="w-6 h-6 text-yellow-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Welcome back, {currentEmp.name}!
                </h1>
                {isLiveConnected && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1 flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800 font-mono">
                  ID: {currentEmp.employeeId}
                </span>
                <span>•</span>
                <span>Lead Gen Specialist</span>
                <span>•</span>
                <span>Team Leader: <strong className="text-gray-800 dark:text-gray-200">{currentEmp.teamLeader} ({currentEmp.teamLeaderCode})</strong></span>
              </p>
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

            <Button
              onClick={() => loadDashboard('all')}
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-xl"
              title="View full team leader overview"
            >
              <Users className="w-3.5 h-3.5" />
              Team Overview
            </Button>

            <Link href="/lead-gen/leads">
              <Button
                size="sm"
                className="gap-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white shadow-sm shadow-purple-500/20"
              >
                <Target className="w-4 h-4" />
                All Team Leads
              </Button>
            </Link>
          </div>
        </div>

        {/* 1-Click Form Share Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-700 p-6 text-white shadow-xl shadow-purple-500/15 border border-purple-400/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-white/15 backdrop-blur-md text-purple-100">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                Your Unique Student Form Link
              </div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                Share this link to earn credit for every registration
              </h2>
              <p className="text-xs text-purple-100/90 leading-relaxed">
                Your counselor code (<span className="font-mono font-bold bg-white/20 px-1.5 py-0.5 rounded">{currentEmp.employeeId}</span>) is pre-filled. Every student submission through this link immediately increments your daily {empDailyTarget > 0 ? `${empDailyTarget} ` : ''}leads goal!
              </p>
            </div>

            {formUrl ? (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-shrink-0">
              <Button
                onClick={() => handleCopyShareLink(currentEmp.employeeId)}
                className="bg-white text-purple-700 hover:bg-purple-50 font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-black/10 flex items-center gap-2"
              >
                {copiedCode === currentEmp.employeeId ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-700">Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Form Link</span>
                  </>
                )}
              </Button>

              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Hi! Here is the official Adyapan program registration form: ${formUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/20 transition-all"
              >
                <Share2 className="w-4 h-4" />
                WhatsApp
              </a>

              <a
                href={formUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs border border-white/20 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Form
              </a>
            </div>
            ) : (
              <span className="text-xs text-purple-100 font-medium">Loading personal capture link...</span>
            )}
          </div>
        </div>

        {/* Personal 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Today's Leads Card */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">Today's Leads</span>
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/40 flex items-center justify-center">
                <Zap className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{empStats.todayCount}</span>
              <span className="text-xs text-gray-400">{empDailyTarget > 0 ? `/ ${empDailyTarget} daily target` : 'leads today'}</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
              <span>Progress</span>
              <span className="font-semibold text-purple-600">{empStats.targetPercent}%</span>
            </div>
            <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full mt-1.5 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  empDailyTarget > 0 && empStats.todayCount >= empDailyTarget ? 'bg-emerald-500' : 'bg-purple-600'
                )}
                style={{ width: `${empStats.targetPercent}%` }}
              />
            </div>
          </div>

          {/* Remaining to Target */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Remaining Today</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/40 flex items-center justify-center">
                <Target className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{empStats.remainingToday}</span>
              <span className="text-xs text-gray-400">leads needed</span>
            </div>
            <p className="text-xs text-gray-500 mt-3">
              {empDailyTarget > 0 && empStats.todayCount >= empDailyTarget ? '🎉 Daily goal achieved!' : 'Share your form link to reach your target.'}
            </p>
          </div>

          {/* This Month's Leads */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">This Month</span>
              <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center">
                <Calendar className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{empStats.monthCount}</span>
              <span className="text-xs text-gray-400">leads this month</span>
            </div>
            <p className="text-xs text-gray-500 mt-3">
              Monthly Goal: <strong className="text-gray-900 dark:text-white font-semibold">{empMonthlyTarget > 0 ? empMonthlyTarget.toLocaleString() : '—'}</strong> leads
            </p>
          </div>

          {/* Cumulative Total */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">All-Time Total</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 flex items-center justify-center">
                <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <div className="flex items-baseline gap-2 mt-3">
              <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{empStats.totalCount}</span>
              <span className="text-xs text-gray-400">leads attributed</span>
            </div>
            <p className="text-xs text-gray-500 mt-3">
              Counselor Code: <strong className="font-mono text-purple-600 dark:text-purple-400 font-bold">{currentEmp.employeeId}</strong>
            </p>
          </div>
        </div>

        {/* My Leads Table */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-white">My Captured Leads</h2>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                  {myFilteredLeads.length} Leads
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Students who registered through your personal counselor link ({currentEmp.employeeId}).
              </p>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search my leads..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-500 w-full sm:w-64"
              />
            </div>
          </div>

          {myFilteredLeads.length === 0 ? (
            <div className="p-12 text-center text-gray-400 space-y-3">
              <Target className="w-10 h-10 mx-auto text-purple-400/40" />
              <div>
                <p className="text-sm font-bold text-gray-800 dark:text-gray-200">No leads captured yet today</p>
                <p className="text-xs text-gray-500 mt-1">
                  Copy your unique link above and share it with students to start capturing leads!
                </p>
              </div>
              <Button
                onClick={() => handleCopyShareLink(currentEmp.employeeId)}
                size="sm"
                className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl gap-2 text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy My Form Link
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/50 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Mobile Number</th>
                    <th className="py-2.5 px-3">College & Branch</th>
                    <th className="py-2.5 px-3">Course Interested</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Submitted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-medium">
                  {myFilteredLeads.map(lead => (
                    <tr key={lead.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-gray-900 dark:text-white">{lead.name || 'Student'}</div>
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

                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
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

        {/* Team Leaderboard Strip (Compact Motivation) */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-500" />
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{teamLeader?.teamName || 'Lead Generation'} Leaderboard Today</h3>
            </div>
            <span className="text-xs text-gray-400">
              {empDailyTarget > 0 ? `Daily Target: ${empDailyTarget} leads` : 'Live Today Count'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {(data?.members || []).slice(0, 6).map((m, idx) => {
              const isMe = m.employeeId === currentEmp.employeeId
              return (
                <div
                  key={m.employeeId}
                  className={cn(
                    'p-3 rounded-xl border text-center transition-all',
                    isMe
                      ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-700 ring-2 ring-purple-400/30'
                      : 'bg-gray-50/50 dark:bg-gray-800/40 border-gray-100 dark:border-gray-800'
                  )}
                >
                  <div className="text-[10px] font-bold text-gray-400">
                    {idx === 0 ? '🥇 1st' : idx === 1 ? '🥈 2nd' : idx === 2 ? '🥉 3rd' : `#${idx + 1}`}
                  </div>
                  <div className="text-xs font-bold text-gray-900 dark:text-white truncate mt-0.5">
                    {isMe ? `${m.name.split(' ')[0]} (You)` : m.name.split(' ')[0]}
                  </div>
                  <div className="text-base font-extrabold text-purple-600 mt-1">
                    {m.todayCount}
                  </div>
                  <div className="text-[9px] text-gray-400">{m.targetPercent}%</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 2. TEAM LEADER & ADMIN VIEW
  // ══════════════════════════════════════════════════════════════════════════
  const tlFormUrl = buildLeadCaptureUrl(teamLeader?.employeeId || '')

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {liveLeadNotice && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
          <span>{liveLeadNotice}</span>
          <button onClick={() => setLiveLeadNotice(null)} className="text-emerald-600 hover:underline ml-3">Dismiss</button>
        </div>
      )}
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
                {teamLeader ? (
                  <>Team Leader: <strong className="text-gray-800 dark:text-gray-200">{teamLeader.name}{teamLeader.employeeId ? ` (${teamLeader.employeeId})` : ''}</strong> • </>
                ) : null}
                {summary.totalMembersCount} Lead Gen Specialists
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/lead-gen/lead-form">
            <Button
              variant="outline"
              size="sm"
              className="gap-2 rounded-xl border-purple-200 text-purple-700 hover:bg-purple-50 dark:border-purple-800 dark:text-purple-300"
            >
              <FileEdit className="w-3.5 h-3.5" />
              Edit Lead Form
            </Button>
          </Link>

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
            <span className="text-3xl font-extrabold text-gray-900 dark:text-white">{dailyTarget > 0 ? dailyTarget : '—'}</span>
            <span className="text-xs text-gray-400">leads / employee / day</span>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Monthly Target: <strong className="text-gray-900 dark:text-white font-semibold">{monthlyTarget > 0 ? monthlyTarget.toLocaleString() : '—'}</strong> per person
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
            Supervised by <strong className="text-gray-900 dark:text-white font-semibold">{teamLeader?.name || 'Lead Gen TL'}</strong>
          </p>
        </div>
      </div>

      {/* Lead Gen Team Leader Form Share Card */}
      {teamLeader?.employeeId && (
      <div className="rounded-2xl bg-gradient-to-r from-purple-700 via-purple-600 to-indigo-700 p-5 text-white shadow-lg shadow-purple-500/15 border border-purple-400/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/15 text-purple-100">
              <Sparkles className="w-3 h-3 text-yellow-300" />
              Team Leader Form Share Link ({teamLeader.employeeId})
            </div>
            <h2 className="text-base font-bold text-white">
              Share CRM Lead Form directly as Lead Gen Team Leader — all submissions flow into TL, Manager & Admin feeds
            </h2>
            <p className="text-xs text-purple-100/90">
              Direct TL link leads today: <strong>{teamLeader.stats?.todayCount ?? 0}</strong> • All-time: <strong>{teamLeader.stats?.totalCount ?? 0}</strong>
            </p>
          </div>
          {tlFormUrl ? (
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
            <Button
              onClick={() => handleCopyShareLink(teamLeader.employeeId)}
              className="bg-white text-purple-700 hover:bg-purple-50 font-bold px-4 py-2 rounded-xl text-xs shadow flex items-center gap-2"
            >
              {copiedCode === teamLeader.employeeId ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">TL Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy TL Form Link</span>
                </>
              )}
            </Button>
            <a
              href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Hi! Register using the official Adyapan student form: ${tlFormUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow transition-all"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <a
              href={tlFormUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs border border-white/20 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Form
            </a>
          </div>
          ) : (
            <span className="text-xs text-purple-100 font-medium">Loading team leader link...</span>
          )}
        </div>
      </div>
      )}

      {/* Main Section: Employee Performance Table (Team Leader View) */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Lead Gen Employee Performance Table</h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300">
                {data?.members?.length ?? summary.totalMembersCount} Members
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
                <th className="py-3 px-4">Daily Target{dailyTarget > 0 ? ` (${dailyTarget})` : ''}</th>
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
                          <button
                            type="button"
                            onClick={() => loadDashboard(member.employeeId)}
                            className="font-semibold text-gray-900 dark:text-white hover:text-purple-600 transition-colors text-left"
                            title="Click to view employee workspace"
                          >
                            {member.name}
                          </button>
                          <span className="text-[10px] text-gray-400 block">{member.teamLeader ? `Team ${member.teamLeader.split(' ')[0]}` : 'Lead Gen'}</span>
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
                        (member.dailyTarget > 0 && member.todayCount >= member.dailyTarget) ? 'text-emerald-600' : member.todayCount > 0 ? 'text-purple-600' : 'text-gray-400'
                      )}>
                        {member.todayCount}
                      </span>
                    </td>

                    {/* Daily Target Bar */}
                    <td className="py-3 px-4 w-44">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-gray-500">
                          <span>{member.dailyTarget > 0 ? `${member.todayCount} / ${member.dailyTarget}` : member.todayCount}</span>
                          <span className="font-bold text-purple-600">{member.targetPercent}%</span>
                        </div>
                        <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all duration-300',
                              (member.dailyTarget > 0 && member.todayCount >= member.dailyTarget) ? 'bg-emerald-500' : 'bg-purple-600'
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
                        title="Copy pre-filled CRM Lead Form link with this employee code"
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
              Live responses submitted by students across Lead Gen share links, CRM Lead Form &amp; Google Form entries.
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
              <option value="all">All Employees ({data?.members?.length ?? 0})</option>
              <option value="__direct__">Direct Form (No Counselor Code)</option>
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
                      {getLeadAttrCode(lead) ? (
                        <div className="space-y-0.5">
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-300">
                            <UserCheck className="w-3 h-3 text-purple-600" />
                            <span>{lead.leadGen?.name || getLeadAttrCode(lead)}</span>
                            <span className="text-[9px] font-mono font-bold opacity-70">({lead.leadGen?.code || getLeadAttrCode(lead)})</span>
                          </div>
                          {lead.source === 'crm_lead_form' && lead.referralCode && (
                            <div className="text-[10px] text-gray-400 font-mono">
                              Ref: {lead.referralCode}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="text-gray-400 text-[10px]">
                            {lead.source === 'crm_lead_form' ? 'Direct Lead Form' : 'Direct Google Form'}
                          </span>
                          {lead.source === 'crm_lead_form' && lead.referralCode && (
                            <div className="text-[10px] text-gray-400 font-mono">
                              Ref: {lead.referralCode}
                            </div>
                          )}
                        </div>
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
