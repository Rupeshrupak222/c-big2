"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { DollarSign, CreditCard, Users, UserCheck, TrendingUp } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { mockAnalyticsData, mockTeamLeads } from '@/data/mock-data'

export function DashboardStats() {
  const stats = [
    {
      title: 'Total Revenue',
      value: formatCurrency(mockAnalyticsData.revenue.total),
      icon: DollarSign,
      iconBg: 'bg-orange-50 dark:bg-orange-900/20',
      iconColor: 'text-orange-500',
      accent: 'from-orange-400 to-orange-500',
    },
    {
      title: 'Pending Payments',
      value: formatCurrency(mockAnalyticsData.payments.pending),
      icon: CreditCard,
      iconBg: 'bg-violet-50 dark:bg-violet-900/20',
      iconColor: 'text-violet-500',
      accent: 'from-violet-400 to-violet-500',
    },
    {
      title: 'Total Students',
      value: mockAnalyticsData.students.total.toLocaleString('en-IN'),
      icon: Users,
      iconBg: 'bg-blue-50 dark:bg-blue-900/20',
      iconColor: 'text-blue-500',
      accent: 'from-blue-400 to-blue-500',
    },
    {
      title: 'Total Sales',
      value: mockAnalyticsData.sales.total.toLocaleString('en-IN'),
      icon: TrendingUp,
      iconBg: 'bg-emerald-50 dark:bg-emerald-900/20',
      iconColor: 'text-emerald-500',
      accent: 'from-emerald-400 to-emerald-500',
    },
    {
      title: 'Active Team Leads',
      value: mockTeamLeads.length.toString(),
      icon: UserCheck,
      iconBg: 'bg-sky-50 dark:bg-sky-900/20',
      iconColor: 'text-sky-500',
      accent: 'from-sky-400 to-sky-500',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.title}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05, duration: 0.4 }}
        >
          <div className="relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow overflow-hidden">
            {/* Top accent line */}
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${stat.accent}`} />

            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{stat.title}</p>
              <div className={`w-9 h-9 rounded-xl ${stat.iconBg} flex items-center justify-center`}>
                <stat.icon className={`w-5 h-5 ${stat.iconColor}`} />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
          </div>
        </motion.div>
      ))}
    </div>
  )
}
