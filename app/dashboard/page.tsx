import React from 'react'
import { DashboardStats } from '@/components/dashboard/dashboard-stats'
import { AnalyticsSection } from '@/components/dashboard/analytics-section'
import { RecentTransactions } from '@/components/dashboard/recent-transactions'
import { TopPerformers } from '@/components/dashboard/top-performers'
import { ClientOnly } from '@/components/providers/client-only'

export default function DashboardPage() {
  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50 dark:bg-gray-950">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Welcome back! Here's what's happening with your EdTech business.
          </p>
        </div>
        <ClientOnly fallback={<div className="h-8 w-40 bg-gray-100 rounded-lg animate-pulse" />}>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium" suppressHydrationWarning>
              Last updated: {new Date().toLocaleTimeString()}
            </p>
          </div>
        </ClientOnly>
      </div>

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
