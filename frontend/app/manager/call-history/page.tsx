'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Mail, Phone, Calendar, RefreshCw, ArrowLeft,
  DollarSign, ShoppingCart, TrendingUp, ChevronRight, BarChart3,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency, cn, getInitials, formatDate } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { MemberCallAnalyticsV2 } from '@/components/admin/member-call-analytics'
import { TeamCallReportDashboard } from '@/components/admin/call-report-dashboard'

type TeamMemberData = {
  id: string
  name: string
  email: string
  mobile: string
  role: string
  revenue: number
  sales: number
}

type TeamLeader = {
  id: string
  name: string
  email: string
  mobile: string
  employeeId: string
  designation: string
  joiningDate: string
  teamId: string
  teamName: string
  memberCount: number
  revenue: number
  sales: number
  members: TeamMemberData[]
}

const AVATAR_COLORS = [
  'from-orange-400 to-orange-600',
  'from-blue-400 to-blue-600',
  'from-emerald-400 to-emerald-600',
  'from-purple-400 to-purple-600',
  'from-rose-400 to-rose-600',
  'from-indigo-400 to-indigo-600',
  'from-teal-400 to-teal-600',
  'from-amber-400 to-amber-600',
]

function getAvatarColor(index: number) {
  return AVATAR_COLORS[index % AVATAR_COLORS.length]
}

// ─── Member Call Card ─────────────────────────────────────────────────────────
function MemberCallCard({ member, index }: { member: TeamMemberData; index: number }) {
  const initials = getInitials(member.name)

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 hover:shadow-md transition-all"
    >
      <div className="flex items-start gap-4">
        <div className={cn(
          'w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br',
          getAvatarColor(index + 3)
        )}>
          <span className="text-sm font-bold text-white">{initials}</span>
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">{member.name}</h4>
          <p className="text-xs text-gray-500 mt-0.5">{member.role?.replace(/_/g, ' ') || 'Sales Member'}</p>
          {member.email && (
            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-gray-400">
              <Mail className="w-3 h-3" />
              <span className="truncate">{member.email}</span>
            </div>
          )}
          {member.mobile && (
            <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-400">
              <Phone className="w-3 h-3" />
              <span>{member.mobile}</span>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
        <div className="text-center">
          <p className="text-xs text-gray-400 mb-0.5">Revenue</p>
          <p className="text-sm font-bold text-emerald-600">{formatCurrency(member.revenue)}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-400 mb-0.5">Sales</p>
          <p className="text-sm font-bold text-indigo-600">{member.sales}</p>
        </div>
        <div className="text-center">
          <p className="text-xs text-gray-400 mb-0.5">Conv%</p>
          <p className="text-sm font-bold text-orange-600">100%</p>
        </div>
      </div>

      {/* Analytics button */}
      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
        <MemberCallAnalyticsV2 memberId={member.id} memberName={member.name} />
      </div>
    </motion.div>
  )
}

// ─── Team Leader Detail (shows members' call data) ────────────────────────────
function TeamLeaderCallDetail({
  tl,
  onBack,
}: {
  tl: TeamLeader
  onBack: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      {/* Back + Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br',
            'from-teal-400 to-teal-600'
          )}>
            <span className="text-sm font-bold text-white">{getInitials(tl.name)}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{tl.name}</h2>
            <p className="text-xs text-teal-600">{tl.teamName} · {tl.memberCount} members</p>
          </div>
        </div>
      </div>

      {/* TL Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 text-center">
          <DollarSign className="w-5 h-5 text-emerald-500 mx-auto mb-2" />
          <p className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(tl.revenue)}</p>
          <p className="text-xs text-gray-500">Total Revenue</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 text-center">
          <ShoppingCart className="w-5 h-5 text-indigo-500 mx-auto mb-2" />
          <p className="text-lg font-bold text-gray-900 dark:text-white">{tl.sales}</p>
          <p className="text-xs text-gray-500">Total Sales</p>
        </div>
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 text-center">
          <Users className="w-5 h-5 text-orange-500 mx-auto mb-2" />
          <p className="text-lg font-bold text-gray-900 dark:text-white">{tl.memberCount}</p>
          <p className="text-xs text-gray-500">Members</p>
        </div>
      </div>

      {/* Team Members with Call Analytics */}
      <div>
        <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">Team Members — Call Analytics</h3>
        {tl.members && tl.members.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {tl.members.map((member, idx) => (
              <MemberCallCard key={member.id} member={member} index={idx} />
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
            <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-sm text-gray-500">No members in this team yet.</p>
          </div>
        )}
      </div>
    </motion.div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ManagerCallHistoryPage() {
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedTL, setSelectedTL] = useState<TeamLeader | null>(null)
  const [reportTL, setReportTL] = useState<TeamLeader | null>(null)

  async function loadTeamLeaders() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/manager/team-leaders')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load team leaders')
      setTeamLeaders((json.teamLeaders ?? json.data?.teamLeaders ?? []).map((tl: any) => ({
        id: tl.id,
        name: tl.name || '',
        email: tl.email || '',
        mobile: tl.mobile || '',
        employeeId: tl.employeeId || '',
        designation: tl.designation || '',
        joiningDate: tl.joiningDate || '',
        teamId: tl.teamId || '',
        teamName: tl.teamName || '',
        memberCount: tl.memberCount ?? 0,
        revenue: tl.revenue ?? 0,
        sales: tl.sales ?? 0,
        members: (tl.members ?? []).map((m: any) => ({
          id: m.id,
          name: m.name || '',
          email: m.email || '',
          mobile: m.mobile || '',
          role: m.role || 'SALES_MEMBER',
          revenue: m.revenue ?? 0,
          sales: m.sales ?? 0,
        })),
      })))
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadTeamLeaders() }, [])

  // Show full team call report dashboard
  if (reportTL) {
    return (
      <TeamCallReportDashboard
        leaderId={reportTL.id}
        teamName={reportTL.teamName || reportTL.name}
        onClose={() => setReportTL(null)}
      />
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AdyapanLoader message="Loading call history" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
          <button onClick={loadTeamLeaders} className="ml-3 text-orange-500 underline text-xs">Retry</button>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <AnimatePresence mode="wait">
        {selectedTL ? (
          <TeamLeaderCallDetail
            key="detail"
            tl={selectedTL}
            onBack={() => setSelectedTL(null)}
          />
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            {/* Header */}
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                  <Phone className="w-6 h-6 text-teal-500" />
                  Call History
                </h1>
                <p className="text-sm text-gray-500 mt-1">
                  {teamLeaders.length} team leader{teamLeaders.length !== 1 ? 's' : ''} — view call analytics and reports
                </p>
              </div>
              <button onClick={loadTeamLeaders} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </motion.div>

            {/* Team Leader Cards */}
            {teamLeaders.length === 0 ? (
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
                <Phone className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No team leaders found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {teamLeaders.map((tl, i) => {
                  const initials = getInitials(tl.name)
                  const convRate = tl.sales > 0 ? Math.round((tl.sales / Math.max(tl.sales, 1)) * 100) : 0

                  return (
                    <motion.div
                      key={tl.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden hover:shadow-lg transition-all group"
                    >
                      {/* Colored top bar */}
                      <div className={cn('h-1.5 bg-gradient-to-r', getAvatarColor(i))} />

                      <div className="p-5">
                        {/* Header */}
                        <div className="flex items-start gap-4">
                          <div className={cn(
                            'w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br shadow-lg',
                            getAvatarColor(i)
                          )}>
                            <span className="text-lg font-bold text-white">{initials}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">{tl.name}</h3>
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                                Active
                              </span>
                            </div>
                            <p className="text-xs text-orange-600 font-medium mt-0.5">{tl.designation || 'Team Leader'}</p>
                            <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 bg-orange-50 dark:bg-orange-900/20 text-orange-600 rounded-lg text-xs font-semibold">
                              <Users className="w-3 h-3" />
                              {tl.teamName}
                            </span>
                          </div>
                        </div>

                        {/* Contact */}
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            <Mail className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                            <span className="truncate">{tl.email}</span>
                          </div>
                          {tl.mobile && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Phone className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                              <span>{tl.mobile}</span>
                            </div>
                          )}
                          {tl.joiningDate && (
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <Calendar className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                              <span>Joined {formatDate(tl.joiningDate)}</span>
                            </div>
                          )}
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-3 gap-3 mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                          <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-3 text-center">
                            <DollarSign className="w-4 h-4 text-emerald-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{formatCurrency(tl.revenue)}</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Revenue</p>
                          </div>
                          <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-3 text-center">
                            <ShoppingCart className="w-4 h-4 text-indigo-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{tl.sales}</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Sales</p>
                          </div>
                          <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-3 text-center">
                            <TrendingUp className="w-4 h-4 text-orange-500 mx-auto mb-1" />
                            <p className="text-sm font-bold text-gray-900 dark:text-white">{convRate}%</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">Conv%</p>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                          <div className="flex-1" onClick={(e) => e.stopPropagation()}>
                            <MemberCallAnalyticsV2 memberId={tl.id} memberName={tl.name} />
                          </div>
                          <button
                            onClick={() => setSelectedTL(tl)}
                            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-teal-500 hover:bg-teal-600 text-white rounded-xl text-xs font-semibold transition-colors"
                          >
                            View Details
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Member count */}
                        <div className="mt-3 text-center">
                          <span className="text-xs text-gray-400">{tl.memberCount} team member{tl.memberCount !== 1 ? 's' : ''}</span>
                        </div>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
