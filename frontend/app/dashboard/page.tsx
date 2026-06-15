'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { DashboardStats } from '@/components/dashboard/dashboard-stats'
import { AnalyticsSection } from '@/components/dashboard/analytics-section'
import { RecentTransactions } from '@/components/dashboard/recent-transactions'
import { TopPerformers } from '@/components/dashboard/top-performers'
import { ClientOnly } from '@/components/providers/client-only'
import { motion } from 'framer-motion'
import { Activity, Clock } from 'lucide-react'
import { getAuthRole } from '@/lib/auth'

export default function DashboardPage() {
  const role = getAuthRole()
  const router = useRouter()

  // Redirect team members to their own dashboard
  React.useEffect(() => {
    if (role === 'teammember') {
      router.replace('/employee-dashboard')
    }
  }, [role, router])

  if (role === 'teammember') return null

  const greeting = role === 'admin' ? 'Admin' : 'Team Leader'

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gradient-to-br from-gray-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Dashboard</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Welcome back, {greeting}! Here&apos;s your business overview.
              </p>
            </div>
          </div>
        </div>
        <ClientOnly fallback={<div className="h-9 w-44 bg-gray-100 rounded-xl animate-pulse" />}>
          <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm">
            <Clock className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <p className="text-xs text-gray-500 font-medium" suppressHydrationWarning>
              Last updated: {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
          </div>
        </ClientOnly>
      </motion.div>

      {/* Stats */}
      <DashboardStats />

      {/* Analytics */}
      <AnalyticsSection />

      {/* Bottom */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2"><RecentTransactions /></div>
        <div className="lg:col-span-1"><TopPerformers /></div>
      </div>
    </div>
  )
}
