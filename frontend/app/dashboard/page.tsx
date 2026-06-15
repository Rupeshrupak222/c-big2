'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { DashboardStats } from '@/components/dashboard/dashboard-stats'
import { AnalyticsSection } from '@/components/dashboard/analytics-section'
import { RecentTransactions } from '@/components/dashboard/recent-transactions'
import { TopPerformers } from '@/components/dashboard/top-performers'
import { ClientOnly } from '@/components/providers/client-only'
import { motion } from 'framer-motion'
import { getAuthRole } from '@/lib/auth'

export default function DashboardPage() {
  const role = getAuthRole()
  const router = useRouter()

  React.useEffect(() => {
    if (role === 'teammember') router.replace('/employee-dashboard')
  }, [role, router])

  if (role === 'teammember') return null

  const greeting = role === 'admin' ? 'Admin' : 'Team Leader'

  return (
    <div className="p-6 lg:p-8 space-y-6 min-h-screen">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Hello, {greeting}!</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Here&apos;s your business overview</p>
        </div>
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
