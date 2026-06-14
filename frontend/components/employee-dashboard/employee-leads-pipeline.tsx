'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { UserCheck, Phone, Star, Calendar, MessageSquare, XCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface Props {
  leads: any[]
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; icon: React.ElementType }> = {
  NEW: { label: 'New', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20', icon: UserCheck },
  CONTACTED: { label: 'Contacted', color: 'text-sky-600', bg: 'bg-sky-50 dark:bg-sky-900/20', icon: Phone },
  INTERESTED: { label: 'Interested', color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', icon: Star },
  DEMO_SCHEDULED: { label: 'Demo Scheduled', color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20', icon: Calendar },
  NEGOTIATION: { label: 'Negotiation', color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20', icon: MessageSquare },
  CONVERTED: { label: 'Converted', color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', icon: UserCheck },
  LOST: { label: 'Lost', color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20', icon: XCircle },
}

export function EmployeeLeadsPipeline({ leads }: Props) {
  // Group leads by status
  const grouped = leads.reduce((acc: Record<string, number>, lead: any) => {
    const status = lead.status || 'NEW'
    acc[status] = (acc[status] || 0) + 1
    return acc
  }, {})

  const pipeline = Object.entries(STATUS_CONFIG).map(([key, config]) => ({
    key,
    ...config,
    count: grouped[key] || 0,
  }))

  const recentLeads = leads.slice(0, 5)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, duration: 0.4 }}
    >
      <Card className="border-0 shadow-md bg-white dark:bg-gray-800 h-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-orange-500" />
            Lead Pipeline
            <span className="ml-auto text-xs font-normal text-gray-400">
              {leads.length} total
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Pipeline summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {pipeline.filter(p => p.count > 0).map(item => {
              const Icon = item.icon
              return (
                <div key={item.key} className={`${item.bg} rounded-lg p-2.5 flex items-center gap-2`}>
                  <Icon className={`w-3.5 h-3.5 ${item.color}`} />
                  <span className={`text-xs font-semibold ${item.color}`}>{item.count}</span>
                  <span className="text-[10px] text-gray-500 truncate">{item.label}</span>
                </div>
              )
            })}
          </div>

          {/* Recent leads list */}
          {recentLeads.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-700">
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">Recent Leads</p>
              {recentLeads.map((lead: any) => {
                const config = STATUS_CONFIG[lead.status] || STATUS_CONFIG.NEW
                return (
                  <div key={lead.id} className="flex items-center justify-between py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {lead.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {lead.courseInterested?.name || lead.email || '—'}
                      </p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${config.bg} ${config.color}`}>
                      {config.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          {leads.length === 0 && (
            <div className="text-center py-6 text-sm text-gray-400">
              No leads assigned yet
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
