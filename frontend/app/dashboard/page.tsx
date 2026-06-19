'use client'

import React from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { RefreshCw, Target, TrendingUp, Users, DollarSign } from 'lucide-react'
import { DashboardStats } from '@/components/dashboard/dashboard-stats'
import { AnalyticsSection } from '@/components/dashboard/analytics-section'
import { RecentTransactions } from '@/components/dashboard/recent-transactions'
import { TopPerformers } from '@/components/dashboard/top-performers'
import { getAuthRole } from '@/lib/auth'
import { useAdminLiveData } from '@/lib/use-admin-live-data'
import { formatCurrency } from '@/lib/utils'

export default function DashboardPage() {
  const role = getAuthRole()
  const router = useRouter()

  const { dashboard, loading, error, isLive, lastUpdated, reload } = useAdminLiveData()

  React.useEffect(() => {
    if (role === 'teammember') router.replace('/employee-dashboard')
    if (role === 'hr') router.replace('/hr/dashboard')
  }, [role, router])

  if (role === 'teammember' || role === 'hr') return null

  const greeting = role === 'admin' || role === 'superadmin' ? 'Admin' : 'Team Leader'

  return (
    <div className="p-6 lg:p-8 space-y-6 min-h-screen">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Hello, {greeting}!</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Live business overview · Supabase + Firebase connected
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-gray-400 hidden sm:block">
              Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
          <button
            onClick={() => void reload()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </motion.div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
          <span className="font-semibold">Error:</span> {error}
          <button onClick={() => void reload()} className="ml-auto underline">Retry</button>
        </div>
      )}

      {/* Live stats from Supabase */}
      <DashboardStats data={dashboard} loading={loading} isLive={isLive} />

      {/* Team performance summary */}
      {!loading && dashboard && dashboard.teamWiseRevenue.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          {dashboard.teamWiseRevenue.slice(0, 4).map((team, i) => (
            <div key={team.teamId}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
              <p className="text-xs font-semibold text-gray-400 uppercase truncate">{team.teamName}</p>
              <p className="text-lg font-bold text-gray-900 dark:text-white mt-1">
                {formatCurrency(team.revenue)}
              </p>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                <span>{team.totalEnrollments} enrollments</span>
                <span>{team.totalSales} sales</span>
              </div>
              {team.teamLeader && (
                <p className="text-xs text-orange-600 mt-1 truncate">TL: {team.teamLeader}</p>
              )}
            </div>
          ))}
        </motion.div>
      )}

      {/* Analytics — uses real data via Supabase */}
      <AnalyticsSection dashboard={dashboard} loading={loading} />

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentTransactions
            transactions={dashboard?.recentTransactions}
            loading={loading}
          />
        </div>
        <div className="lg:col-span-1">
          <TopPerformers
            performers={dashboard?.topPerformingSalesMembers}
            loading={loading}
          />
        </div>
      </div>
    </div>
  )
}
