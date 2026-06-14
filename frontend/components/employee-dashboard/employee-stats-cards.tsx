'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { DollarSign, Users, TrendingUp, UserCheck, CreditCard } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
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
      color: 'from-orange-500 to-orange-600',
      bgLight: 'bg-orange-50 dark:bg-orange-900/20',
      iconColor: 'text-orange-500',
    },
    {
      title: 'Pending Payments',
      value: formatCurrency(summary.ownPendingPayments),
      icon: CreditCard,
      color: 'from-violet-500 to-violet-600',
      bgLight: 'bg-violet-50 dark:bg-violet-900/20',
      iconColor: 'text-violet-500',
    },
    {
      title: 'My Students',
      value: summary.ownConvertedStudents.toString(),
      icon: Users,
      color: 'from-blue-500 to-blue-600',
      bgLight: 'bg-blue-50 dark:bg-blue-900/20',
      iconColor: 'text-blue-500',
    },
    {
      title: 'My Leads',
      value: summary.ownLeads.toString(),
      icon: UserCheck,
      color: 'from-emerald-500 to-emerald-600',
      bgLight: 'bg-emerald-50 dark:bg-emerald-900/20',
      iconColor: 'text-emerald-500',
    },
    {
      title: 'Total Sales',
      value: summary.ownSales.toString(),
      icon: TrendingUp,
      color: 'from-sky-500 to-sky-600',
      bgLight: 'bg-sky-50 dark:bg-sky-900/20',
      iconColor: 'text-sky-500',
    },
  ]

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.title}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05, duration: 0.35 }}
        >
          <Card className="border-0 shadow-md hover:shadow-lg transition-all duration-300 bg-white dark:bg-gray-800 overflow-hidden relative group">
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${stat.color}`} />
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  {stat.title}
                </p>
                <div className={`${stat.bgLight} p-2 rounded-lg group-hover:scale-110 transition-transform`}>
                  <stat.icon className={`w-4 h-4 ${stat.iconColor}`} strokeWidth={2} />
                </div>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  )
}
