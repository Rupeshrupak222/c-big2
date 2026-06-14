'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Activity, Clock, DollarSign, Users, TrendingUp,
  BookOpen, CreditCard, Target, AlertCircle, RefreshCw
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/lib/utils'
import { apiUrl } from '@/lib/api-base'
import { getAuthUserId } from '@/lib/auth'
import { EmployeeStatsCards } from './employee-stats-cards'
import { EmployeeLeadsPipeline } from './employee-leads-pipeline'
import { EmployeeRecentPayments } from './employee-recent-payments'
import { EmployeeCourseSales } from './employee-course-sales'
import { EmployeeTargetProgress } from './employee-target-progress'

export interface EmployeeDashboardData {
  success: boolean
  salesperson: {
    id: string
    name: string
    email: string
    mobile: string
    teamId: string | null
    teamName: string | null
  }
  summary: {
    ownRevenue: number
    ownPendingPayments: number
    ownConvertedStudents: number
    ownLeads: number
    ownSales: number
  }
  leads: any[]
  enrolledStudents: any[]
  courseSales: any[]
  recentPayments: any[]
  targetProgress: {
    revenue: number
    target: number
    percentage: number
  }
}

export function EmployeeDashboardContent() {
  const [data, setData] = useState<EmployeeDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const userId = getAuthUserId()
      if (!userId) {
        setError('User ID not found. Please log in again.')
        setLoading(false)
        return
      }
      const response = await fetch(apiUrl(`/sales/dashboard?userId=${encodeURIComponent(userId)}`), {
        headers: { 'X-User-Id': userId }
      })
      const result = await response.json()
      if (!response.ok || !result.success) {
        setError(result.message || 'Failed to load dashboard')
      } else {
        setData(result)
      }
    } catch (err) {
      setError('Unable to connect to server. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchDashboard()
  }, [])

  if (loading) {
    return <LoadingState />
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchDashboard} />
  }

  if (!data) return null

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gradient-to-br from-gray-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              My Dashboard
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              Welcome back, {data.salesperson.name}!
              {data.salesperson.teamName && (
                <span className="ml-2 text-orange-500 font-medium">
                  • {data.salesperson.teamName}
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchDashboard}
            className="p-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4 text-gray-500" />
          </button>
          <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <p className="text-xs text-gray-500 font-medium" suppressHydrationWarning>
              Last updated: {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <EmployeeStatsCards summary={data.summary} />

      {/* Target Progress */}
      <EmployeeTargetProgress targetProgress={data.targetProgress} />

      {/* Middle Section: Leads + Course Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <EmployeeLeadsPipeline leads={data.leads} />
        <EmployeeCourseSales courseSales={data.courseSales} />
      </div>

      {/* Recent Payments */}
      <EmployeeRecentPayments payments={data.recentPayments} />
    </div>
  )
}

function LoadingState() {
  return (
    <div className="p-6 space-y-6 min-h-screen bg-gradient-to-br from-gray-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-gray-700 animate-pulse" />
        <div className="space-y-2">
          <div className="h-6 w-40 bg-gray-200 dark:bg-gray-700 rounded animate-pulse" />
          <div className="h-4 w-56 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-28 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 animate-pulse" />
        ))}
      </div>
    </div>
  )
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-6 min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Something went wrong</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{message}</p>
        </div>
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Try Again
        </button>
      </div>
    </div>
  )
}
