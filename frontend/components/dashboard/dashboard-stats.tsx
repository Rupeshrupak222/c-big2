"use client"

import React from 'react'
import { motion } from 'framer-motion'
import { DollarSign, CreditCard, Users, TrendingUp, UserCheck, AlertCircle, Wifi, WifiOff, PhoneCall, PhoneIncoming, Briefcase } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import type { AdminDashboardData } from '@/lib/admin-api'

interface DashboardStatsProps {
  data?: AdminDashboardData | null
  loading?: boolean
  isLive?: boolean
}

export function DashboardStats({ data, loading = false, isLive = false }: DashboardStatsProps) {
  const summary = data?.summary

  const stats = [
    {
      title: 'Employees',
      value: loading ? '—' : (summary?.totalEmployees ?? 0).toLocaleString('en-IN'),
      icon: Briefcase,
      iconBg: 'bg-blue-50 dark:bg-blue-900/20',
      iconColor: 'text-blue-500',
      accent: 'from-blue-400 to-blue-500',
    },
    {
      title: 'Total Leads',
      value: loading ? '—' : (summary?.totalLeads ?? 0).toLocaleString('en-IN'),
      icon: PhoneCall,
      iconBg: 'bg-purple-50 dark:bg-purple-900/20',
      iconColor: 'text-purple-500',
      accent: 'from-purple-400 to-purple-500',
    },
    {
      title: 'Connected',
      value: loading ? '—' : (summary?.connectedLeads ?? 0).toLocaleString('en-IN'),
      icon: PhoneIncoming,
      iconBg: 'bg-green-50 dark:bg-green-900/20',
      iconColor: 'text-green-500',
      accent: 'from-green-400 to-green-500',
    },
    {
      title: 'Sales',
      value: loading ? '—' : (summary?.totalSales ?? 0).toLocaleString('en-IN'),
      icon: TrendingUp,
      iconBg: 'bg-orange-50 dark:bg-orange-900/20',
      iconColor: 'text-orange-500',
      accent: 'from-orange-400 to-orange-500',
    },
    {
      title: 'Total Revenue',
      value: loading ? '—' : formatCurrency(summary?.totalRevenue ?? 0),
      icon: DollarSign,
      iconBg: 'bg-amber-50 dark:bg-amber-900/20',
      iconColor: 'text-amber-500',
      accent: 'from-amber-400 to-amber-500',
    },
    {
      title: 'Pending Payments',
      value: loading ? '—' : formatCurrency(summary?.pendingAmount ?? 0),
      icon: CreditCard,
      iconBg: 'bg-violet-50 dark:bg-violet-900/20',
      iconColor: 'text-violet-500',
      accent: 'from-violet-400 to-violet-500',
    },
    {
      title: 'Overdue Amount',
      value: loading ? '—' : formatCurrency(summary?.overdueAmount ?? 0),
      icon: AlertCircle,
      iconBg: 'bg-red-50 dark:bg-red-900/20',
      iconColor: 'text-red-500',
      accent: 'from-red-400 to-red-500',
    },
    {
      title: 'Total Students',
      value: loading ? '—' : (summary?.totalStudents ?? 0).toLocaleString('en-IN'),
      icon: Users,
      iconBg: 'bg-sky-50 dark:bg-sky-900/20',
      iconColor: 'text-sky-500',
      accent: 'from-sky-400 to-sky-500',
    },
    {
      title: 'Team Leaders',
      value: loading ? '—' : (summary?.totalTeamLeaders ?? 0).toLocaleString('en-IN'),
      icon: UserCheck,
      iconBg: 'bg-indigo-50 dark:bg-indigo-900/20',
      iconColor: 'text-indigo-500',
      accent: 'from-indigo-400 to-indigo-500',
    },
  ]

  return (
    <div className="space-y-2">
      {/* Live indicator */}
      <div className="flex items-center justify-end gap-1.5 text-xs">
        {isLive ? (
          <>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-emerald-600 font-medium">Live</span>
          </>
        ) : (
          <>
            <WifiOff className="h-3 w-3 text-gray-400" />
            <span className="text-gray-400">Not live</span>
          </>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-9 gap-4">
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

              {loading ? (
                <div className="h-8 w-24 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
              ) : (
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
              )}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
