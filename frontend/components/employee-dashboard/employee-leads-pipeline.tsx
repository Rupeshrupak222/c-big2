'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { UserCheck, Phone, Star, Calendar, MessageSquare, XCircle, ArrowRight } from 'lucide-react'

interface Props {
  leads: any[]
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; ring: string; icon: React.ElementType }> = {
  NEW: { label: 'New', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-900/20', ring: 'ring-blue-500/20', icon: UserCheck },
  CONTACTED: { label: 'Contacted', color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-900/20', ring: 'ring-sky-500/20', icon: Phone },
  INTERESTED: { label: 'Interested', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20', ring: 'ring-amber-500/20', icon: Star },
  DEMO_SCHEDULED: { label: 'Demo', color: 'text-purple-600 dark:text-purple-400', bg: 'bg-purple-50 dark:bg-purple-900/20', ring: 'ring-purple-500/20', icon: Calendar },
  NEGOTIATION: { label: 'Negotiation', color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-900/20', ring: 'ring-orange-500/20', icon: MessageSquare },
  CONVERTED: { label: 'Converted', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20', ring: 'ring-emerald-500/20', icon: UserCheck },
  LOST: { label: 'Lost', color: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20', ring: 'ring-red-500/20', icon: XCircle },
}

export function EmployeeLeadsPipeline({ leads }: Props) {
  const grouped = leads.reduce((acc: Record<string, number>, lead: any) => {
    const status = lead.status || 'NEW'
    acc[status] = (acc[status] || 0) + 1
    return acc
  }, {})

  const pipeline = Object.entries(STATUS_CONFIG)
    .map(([key, config]) => ({ key, ...config, count: grouped[key] || 0 }))
    .filter(p => p.count > 0)

  const recentLeads = leads.slice(0, 5)

  return (
    <div className="rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700/50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center">
            <UserCheck className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Lead Pipeline</h3>
            <p className="text-[11px] text-gray-400">{leads.length} total leads</p>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Pipeline chips */}
        {pipeline.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pipeline.map(item => {
              const Icon = item.icon
              return (
                <div key={item.key} className={`${item.bg} ${item.color} rounded-lg px-3 py-1.5 flex items-center gap-1.5 ring-1 ${item.ring}`}>
                  <Icon className="w-3.5 h-3.5" />
                  <span className="text-xs font-bold">{item.count}</span>
                  <span className="text-[10px] opacity-80">{item.label}</span>
                </div>
              )
            })}
          </div>
        )}

        {/* Recent leads */}
        {recentLeads.length > 0 && (
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">Recent</p>
            {recentLeads.map((lead: any, i: number) => {
              const config = STATUS_CONFIG[lead.status] || STATUS_CONFIG.NEW
              return (
                <motion.div
                  key={lead.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between py-2.5 px-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                      {lead.name}
                    </p>
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      {lead.courseInterested?.name || lead.email || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${config.bg} ${config.color}`}>
                      {config.label}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {leads.length === 0 && (
          <div className="text-center py-10">
            <div className="w-12 h-12 mx-auto rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mb-3">
              <UserCheck className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-sm text-gray-400 font-medium">No leads assigned yet</p>
          </div>
        )}
      </div>
    </div>
  )
}
