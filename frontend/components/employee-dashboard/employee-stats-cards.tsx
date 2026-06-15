'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { DollarSign, Users, TrendingUp, UserCheck, CreditCard, ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'

interface Props {
  summary: {
    ownRevenue: number
    ownPendingPayments: number
    ownConvertedStudents: number
    ownLeads: number
    ownSales: number
  }
}

export function EmployeeStatsCards({ summary }: Props) {
  const stats = [
    {
      title: 'My Revenue',
      value: formatCurrency(summary.ownRevenue),
      icon: DollarSign,
      gradient: 'from-orange-500 to-amber-500',
      shadowColor: 'shadow-orange-500/20',
      trend: '+12.5%',
      trendUp: true,
    },
    {
      title: 'Pending',
      value: formatCurrency(summary.ownPendingPayments),
      icon: CreditCard,
      gradient: 'from-violet-500 to-purple-500',
      shadowColor: 'shadow-violet-500/20',
      trend: '-3.2%',
      trendUp: false,
    },
    {
      title: 'Students',
      value: summary.ownConvertedStudents.toString(),
      icon: Users,
      gradient: 'from-blue-500 to-cyan-500',
      shadowColor: 'shadow-blue-500/20',
      trend: '+8.1%',
      trendUp: true,
    },
    {
      title: 'Leads',
      value: summary.ownLeads.toString(),
      icon: UserCheck,
      gradient: 'from-emerald-500 to-teal-500',
      shadowColor: 'shadow-emerald-500/20',
      trend: '+5.4%',
      trendUp: true,
    },
    {
      title: 'Sales',
      value: summary.ownSales.toString(),
      icon: TrendingUp,
      gradient: 'from-rose-500 to-pink-500',
      shadowColor: 'shadow-rose-500/20',
      trend: '+15.3%',
      trendUp: true,
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.title}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: index * 0.06, duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        >
          <div className={`relative overflow-hidden rounded-2xl bg-white dark:bg-gray-800/80 border border-gray-100 dark:border-gray-700/50 p-5 hover:shadow-lg ${stat.shadowColor} transition-all duration-300 group`}>
            {/* Background gradient orb */}
            <div className={`absolute -top-8 -right-8 w-24 h-24 rounded-full bg-gradient-to-br ${stat.gradient} opacity-[0.08] group-hover:opacity-[0.15] transition-opacity duration-500 blur-xl`} />
            
            <div className="relative">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${stat.gradient} flex items-center justify-center shadow-lg ${stat.shadowColor}`}>
                  <stat.icon className="w-5 h-5 text-white" strokeWidth={2} />
                </div>
                <div className={`flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${stat.trendUp ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-red-50 dark:bg-red-900/30 text-red-500 dark:text-red-400'}`}>
                  {stat.trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {stat.trend}
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight mb-0.5">
                {stat.value}
              </p>
              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                {stat.title}
              </p>
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  )
}
