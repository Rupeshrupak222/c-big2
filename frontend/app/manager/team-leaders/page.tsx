'use client'

import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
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
  teamName: string
  memberCount: number
  members: TeamMember[]
}

export default function ManagerTeamLeadersPage() {
  const [teamLeaders, setTeamLeaders] = useState<TeamLeader[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  async function loadTeamLeaders() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/manager/team-leaders')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load team leaders')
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
