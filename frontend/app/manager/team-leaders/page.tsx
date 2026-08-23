'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Mail, Phone, Calendar, RefreshCw, ArrowLeft,
  DollarSign, ShoppingCart, TrendingUp, ChevronRight, Activity,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency, cn, getInitials, formatDate } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

type TeamMemberData = {
  id: string
  name: string
  email: string
  mobile: string
  role: string
  revenue: number
  sales: number
  Users, Mail, ChevronDown, ChevronUp, RefreshCw, UserCheck,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

type TeamMember = {
  id: string
  name: string
  email: string
  role: string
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

// Avatar colors for team leaders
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

// ─── Member Card Component ────────────────────────────────────────────────────
function MemberCard({ member, index }: { member: TeamMemberData; index: number }) {
  const initials = getInitials(member.name)
  const convRate = member.sales > 0 ? Math.round((member.sales / Math.max(member.sales, 1)) * 100) : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 hover:shadow-md transition-all"
    >
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className={cn(
          'w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br',
          getAvatarColor(index + 3)
        )}>
          <span className="text-sm font-bold text-white">{initials}</span>
        </div>

        {/* Info */}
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
          <p className="text-sm font-bold text-orange-600">{convRate}%</p>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
        <button className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-xl text-xs font-semibold transition-colors">
          <Activity className="w-3.5 h-3.5" />
          View Calls History
        </button>
      </div>
    </motion.div>
  )
}

// ─── Team Leader Card Component ───────────────────────────────────────────────
function TeamLeaderCard({
  tl,
  index,
  onViewDetails,
}: {
  tl: TeamLeader
  index: number
  onViewDetails: () => void
}) {
  const initials = getInitials(tl.name)
  const convRate = tl.sales > 0 ? Math.round((tl.sales / Math.max(tl.sales, 1)) * 100) : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden hover:shadow-lg transition-all group"
    >
      {/* Colored top bar */}
      <div className={cn('h-1.5 bg-gradient-to-r', getAvatarColor(index))} />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className={cn(
            'w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 bg-gradient-to-br shadow-lg',
            getAvatarColor(index)
          )}>
            <span className="text-lg font-bold text-white">{initials}</span>
          </div>

          {/* Info */}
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

        {/* Contact details */}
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
          <button className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-gray-50 hover:bg-gray-100 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition-colors">
            <Activity className="w-3.5 h-3.5" />
            View Calls History
          </button>
          <button
            onClick={onViewDetails}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 px-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-semibold transition-colors"
          >
            View Details
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Members count */}
        <div className="mt-3 text-center">
          <span className="text-xs text-gray-400">{tl.memberCount} team member{tl.memberCount !== 1 ? 's' : ''}</span>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Team Leader Detail View (shows members) ──────────────────────────────────
function TeamLeaderDetail({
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
      {/* Back button + TL header */}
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
            'from-orange-400 to-orange-600'
          )}>
            <span className="text-sm font-bold text-white">{getInitials(tl.name)}</span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{tl.name}</h2>
            <p className="text-xs text-orange-600">{tl.teamName} · {tl.memberCount} members</p>
          </div>
        </div>
      </div>

      {/* TL Stats Summary */}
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

      {/* Members Grid */}
      <div>
        <h3 className="text-base font-bold text-gray-900 dark:text-white mb-4">Team Members</h3>
        {tl.members && tl.members.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {tl.members.map((member, idx) => (
              <MemberCard key={member.id} member={member} index={idx} />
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

  teamName: string
  memberCount: number
  members: TeamMember[]
}


export default function ManagerTeamLeadersPage() {
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedTL, setSelectedTL] = useState<TeamLeader | null>(null)

  const [expandedId, setExpandedId] = useState<string | null>(null)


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

      setTeamLeaders(json.teamLeaders ?? json.data?.teamLeaders ?? [])

    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadTeamLeaders() }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <AdyapanLoader message="Loading team leaders" />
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
          <TeamLeaderDetail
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
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Team Leaders</h1>
                <p className="text-sm text-gray-500 mt-1">{teamLeaders.length} team leader{teamLeaders.length !== 1 ? 's' : ''} under your management</p>
              </div>
              <button onClick={loadTeamLeaders} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
              </button>
            </motion.div>

            {/* Team Leader Cards Grid */}
            {teamLeaders.length === 0 ? (
              <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
                <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500">No team leaders found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {teamLeaders.map((tl, i) => (
                  <TeamLeaderCard
                    key={tl.id}
                    tl={tl}
                    index={i}
                    onViewDetails={() => setSelectedTL(tl)}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Team Leaders</h1>
          <p className="text-sm text-gray-500 mt-1">{teamLeaders.length} team leader{teamLeaders.length !== 1 ? 's' : ''} under your management</p>
        </div>
        <button onClick={loadTeamLeaders} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
        </button>
      </motion.div>

      {/* Team Leader Cards */}
      {teamLeaders.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
          <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500">No team leaders found.</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {teamLeaders.map((tl, i) => {
          const isExpanded = expandedId === tl.id
          return (
            <motion.div
              key={tl.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden hover:shadow-md transition-all"
            >
              {/* TL Header */}
              <div className="p-5">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-100 to-orange-50 border-2 border-orange-200 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-orange-600">
                      {tl.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{tl.name}</h3>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-gray-500">
                      <Mail className="w-3 h-3" />
                      <span className="truncate">{tl.email}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-50 text-orange-600 rounded-lg text-xs font-semibold">
                        <Users className="w-3 h-3" />
                        {tl.teamName}
                      </span>
                      <span className="text-xs text-gray-400">{tl.memberCount} member{tl.memberCount !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Expand/Collapse Toggle */}
              {tl.members && tl.members.length > 0 && (
                <>
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : tl.id)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 border-t border-gray-100 dark:border-gray-800 text-xs font-semibold text-gray-500 hover:text-orange-600 hover:bg-orange-50/50 transition-colors"
                  >
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {isExpanded ? 'Hide Members' : `Show ${tl.members.length} Members`}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-gray-100 dark:border-gray-800 divide-y divide-gray-50 dark:divide-gray-800">
                          {tl.members.map(member => (
                            <div key={member.id} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                              <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                                <UserCheck className="w-3.5 h-3.5 text-gray-500" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{member.name}</p>
                                <p className="text-xs text-gray-500 truncate">{member.email}</p>
                              </div>
                              <span className={cn(
                                'px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide',
                                member.role === 'TEAM_LEADER' ? 'bg-indigo-50 text-indigo-600' :
                                member.role === 'HR' ? 'bg-purple-50 text-purple-600' :
                                member.role === 'TECH' ? 'bg-cyan-50 text-cyan-600' :
                                'bg-gray-100 text-gray-600'
                              )}>
                                {member.role?.replace('_', ' ') || 'Member'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </motion.div>
          )
        })}
      </div>

    </div>
  )
}
