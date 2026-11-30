'use client'

import React, { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  AlertCircle, RefreshCw, MoreHorizontal,
  ChevronLeft, ChevronRight, CheckCircle2,
  UserCheck, Phone, Star, Calendar, MessageSquare, XCircle,
  BookOpen, Target, CreditCard, TrendingUp, Plus, IndianRupee, Clock
} from 'lucide-react'
import { authFetch, getAuthUserId } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { ClientOnly } from '@/components/providers/client-only'
import { getProfile } from '@/lib/profile-store'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import { SaleDeleteAction, SaleDiscountBadge } from '@/components/employee-dashboard/sale-delete-action'
import type { SaleDeletionRecord } from '@/lib/sales-api'
import Link from 'next/link'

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
    verifiedSalesCount?: number
    pendingSalesCount?: number
    totalDealValue?: number
  }
  leads: any[]
  enrolledStudents: any[]
  courseSales: any[]
  recentSales?: any[]
  recentPayments: any[]
  monthlySeries?: Array<number | { month: string; monthIndex?: number; revenue: number; salesCount?: number }>
  payrollPreview?: {
    ruleApplied: boolean
    ruleId?: string | null
    ruleName: string | null
    revenueBasis?: string
    slabBasis?: string
    baseSalaryMode?: string
    targetAmount: number
    targetAchievementPct: number
    matchedTierLabel: string | null
    commissionPct: number
    salesCommission: number
    milestoneBonus: number
    totalSalesIncentive: number
    baseFactorPct: number
    verifiedRevenue: number
    salesCount: number
    pendingSalesCount: number
  } | null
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
  const [internStatus, setInternStatus] = useState<{
    isTemporary: boolean
    internCode?: string
    internName?: string
    collegeName?: string
    accessExpiresAt?: string
    remainingDays?: number
    remainingHours?: number
    formattedRemaining?: string
  } | null>(null)
  const [showAddSale, setShowAddSale] = useState(false)
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const [deleteSaleError, setDeleteSaleError] = useState('')

  const fetchDashboard = async () => {
    setLoading(true)
    setError(null)
    try {
      const userId = getAuthUserId()
      if (!userId) { setError('User ID not found. Please log in again.'); setLoading(false); return }
      const response = await authFetch('/sales/dashboard')
      const result = await response.json()
      if (!response.ok || !result.success) { setError(result.message || 'Failed to load dashboard') }
      else { setData(result) }
    } catch { setError('Unable to connect to server. Please try again.') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    fetchDashboard()
    authFetch('/me/access-status')
      .then(res => res.json())
      .then(resData => {
        if (resData?.isTemporary && !resData?.isExpired) {
          setInternStatus(resData)
        }
      })
      .catch(() => {})
  }, [])

  if (loading) return <DashboardSkeleton />
  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />
  if (!data) return null

  const firstName = data.salesperson.name.split(' ')[0]
  const recentSales = data.recentSales || data.enrolledStudents || []

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      {/* 17-Day Temporary Sales Intern Countdown Banner */}
      {internStatus && internStatus.isTemporary && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-orange-500 via-orange-600 to-amber-600 text-white shadow-lg shadow-orange-500/20"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center flex-shrink-0">
                <Clock className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-wide">TEMPORARY SALES INTERN</span>
                  <span className="font-mono text-xs bg-black/25 px-2 py-0.5 rounded-md font-semibold">
                    {internStatus.internCode}
                  </span>
                </div>
                <p className="text-xs text-orange-100 mt-0.5">
                  Welcome {internStatus.internName || 'Intern'} {internStatus.collegeName ? `(${internStatus.collegeName})` : ''} • Your 17-day assignment is active.
                </p>
                {internStatus.accessExpiresAt && (
                  <p className="text-[11px] text-orange-200 mt-1">
                    Valid until: {new Date(internStatus.accessExpiresAt).toLocaleDateString()} {new Date(internStatus.accessExpiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto">
              <div className="bg-white/20 backdrop-blur-md px-4 py-2 rounded-xl text-center border border-white/20">
                <span className="block text-[10px] uppercase tracking-wider text-orange-100 font-semibold">Time Remaining</span>
                <span className="text-base sm:text-lg font-black font-mono tracking-tight text-white">
                  {internStatus.formattedRemaining}
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6 sm:mb-8">
        <div>
          <motion.h1 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            Hello, {firstName}!
          </motion.h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Here&apos;s your performance overview
            {data.salesperson.teamName && <span className="text-orange-500 font-medium"> • {data.salesperson.teamName}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowAddSale(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 hover:bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Sale
          </button>
          <button onClick={fetchDashboard} className="w-10 h-10 rounded-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
            <RefreshCw className="w-4 h-4 text-gray-600 dark:text-gray-300" />
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <StatCard title="Verified Revenue" value={formatCurrency(data.summary.ownRevenue)} icon="revenue" />
        <StatCard title="Pending Approval" value={`${data.summary.pendingSalesCount ?? 0} (${formatCurrency(data.summary.ownPendingPayments)})`} icon="pending" />
        <StatCard title="My Students" value={data.summary.ownConvertedStudents.toString()} icon="students" />
        <StatCard title="My Leads" value={data.summary.ownLeads.toString()} icon="leads" />
        <StatCard title="Verified Sales" value={(data.summary.verifiedSalesCount ?? data.summary.ownSales).toString()} icon="sales" />
      </div>

      {/* Target Progress */}
      <TargetProgress targetProgress={data.targetProgress} />

      {/* Estimated Sales Payroll (read-only live DB preview) */}
      {data.payrollPreview && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
                <IndianRupee className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Estimated Sales Payroll Preview (This Month)</h3>
                <p className="text-xs text-gray-400">
                  {data.payrollPreview.ruleApplied
                    ? `Rule: ${data.payrollPreview.ruleName} • Slab: ${data.payrollPreview.matchedTierLabel || 'None reached yet'}`
                    : 'No active sales payroll rule configured by HR yet'}
                </p>
              </div>
            </div>
            <span className="text-lg font-bold text-emerald-600">
              {formatCurrency(data.payrollPreview.totalSalesIncentive)}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-3">
              <p className="text-gray-400">Verified Revenue</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">{formatCurrency(data.payrollPreview.verifiedRevenue)}</p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-3">
              <p className="text-gray-400">Target Attainment</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">{data.payrollPreview.targetAchievementPct.toFixed(1)}%</p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-3">
              <p className="text-gray-400">Sales Commission ({data.payrollPreview.commissionPct}%)</p>
              <p className="font-bold text-emerald-600 mt-0.5">{formatCurrency(data.payrollPreview.salesCommission)}</p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800/50 p-3">
              <p className="text-gray-400">Milestone Bonus</p>
              <p className="font-bold text-orange-600 mt-0.5">{formatCurrency(data.payrollPreview.milestoneBonus)}</p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Left: Chart + Leads */}
        <div className="lg:col-span-2 space-y-6">
          {/* Sales Chart */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Sales Overview</h2>
              <span className="text-xs font-medium text-gray-400">Monthly Verified Collections</span>
            </div>
            <SalesBarChart courseSales={data.courseSales} revenue={data.summary.ownRevenue} monthlySeries={data.monthlySeries} />
          </motion.div>

          {/* Leads Pipeline */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Lead Pipeline</h2>
              <span className="text-xs text-gray-400 font-medium">{data.leads.length} total</span>
            </div>
            <LeadsPipeline leads={data.leads} />
          </motion.div>
        </div>

        {/* Right: Calendar + Course Sales + Recent Sales */}
        <div className="space-y-6">
          {/* Mini Calendar */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <MiniCalendar />
          </motion.div>

          {/* Course Sales */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Course Sales</h3>
              <span className="text-xs text-gray-400">{data.courseSales.length} courses</span>
            </div>
            <CourseSalesList courseSales={data.courseSales} />
          </motion.div>

          {/* Recent Sales */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-gray-900 dark:text-white">Recent Sales</h3>
              <span className="text-xs text-gray-400">{recentSales.length} total</span>
            </div>
            {deleteSaleError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 mb-3">{deleteSaleError}</p>
            )}
            <RecentSalesList
              sales={recentSales}
              onDeleted={fetchDashboard}
              onEdit={setEditingSale}
              onDeleteError={setDeleteSaleError}
            />
          </motion.div>

          {/* Feedback Widget */}
          <FeedbackWidget salespersonName={data.salesperson.name} />
        </div>
      </div>

      <AddSaleModal
        open={showAddSale || Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => { setShowAddSale(false); setEditingSale(null) }}
        onSuccess={fetchDashboard}
      />
    </div>
  )
}

// ── Stat Card ──
function StatCard({ title, value, icon }: { title: string; value: string; icon: string }) {
  const icons: Record<string, React.ReactNode> = {
    revenue: <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" /></svg>,
    students: <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
    sales: <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>,
    pending: <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    leads: <svg className="w-5 h-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>,
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">{title}</p>
        <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center">
          {icons[icon]}
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </motion.div>
  )
}

// ── Target Progress ──
function TargetProgress({ targetProgress }: { targetProgress: { revenue: number; target: number; percentage: number } }) {
  const { revenue, target, percentage } = targetProgress
  const hasTarget = target > 0
  const displayPct = hasTarget ? Math.min(percentage, 100) : 0

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center">
            <Target className="w-5 h-5 text-orange-500" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Monthly Target</h3>
            <p className="text-xs text-gray-400">{hasTarget ? `${formatCurrency(revenue)} of ${formatCurrency(target)}` : 'No target set'}</p>
          </div>
        </div>
        {hasTarget && (
          <span className={`text-sm font-bold ${percentage >= 100 ? 'text-emerald-500' : percentage >= 50 ? 'text-orange-500' : 'text-red-500'}`}>
            {percentage.toFixed(0)}%
          </span>
        )}
      </div>
      <div className="w-full h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${displayPct}%` }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full"
        />
      </div>
    </motion.div>
  )
}

// ── Sales Bar Chart ──
function SalesBarChart({ courseSales, revenue, monthlySeries }: { courseSales: any[]; revenue: number; monthlySeries?: Array<number | { month: string; monthIndex?: number; revenue: number; salesCount?: number }> }) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const currentMonth = new Date().getMonth()
  const monthlyData = Array.isArray(monthlySeries) && monthlySeries.length === 12
    ? monthlySeries.map(v => typeof v === 'number' ? Number(v || 0) : Number(v?.revenue || 0))
    : months.map(() => 0)
  const maxVal = Math.max(...monthlyData, 1)

  return (
    <div className="flex items-end gap-2 h-48">
      {monthlyData.map((val, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${months[i]}: ${formatCurrency(val)}`}>
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: `${(val / maxVal) * 100}%` }}
            transition={{ delay: i * 0.04, duration: 0.5, ease: 'easeOut' }}
            className={`w-full rounded-t-md min-h-[2px] ${i <= currentMonth ? 'bg-gradient-to-t from-orange-500 to-orange-300' : 'bg-gray-100 dark:bg-gray-800'}`}
          />
          <span className="text-[10px] text-gray-400 font-medium">{months[i]}</span>
        </div>
      ))}
    </div>
  )
}

// ── Leads Pipeline ──
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  NEW: { label: 'New', color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20' },
  CONTACTED: { label: 'Contacted', color: 'text-sky-600', bg: 'bg-sky-50 dark:bg-sky-900/20' },
  INTERESTED: { label: 'Interested', color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
  DEMO_SCHEDULED: { label: 'Demo', color: 'text-purple-600', bg: 'bg-purple-50 dark:bg-purple-900/20' },
  NEGOTIATION: { label: 'Negotiation', color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/20' },
  CONVERTED: { label: 'Converted', color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20' },
  LOST: { label: 'Lost', color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
}

function LeadsPipeline({ leads }: { leads: any[] }) {
  const grouped = leads.reduce((acc: Record<string, number>, lead: any) => {
    acc[lead.status || 'NEW'] = (acc[lead.status || 'NEW'] || 0) + 1
    return acc
  }, {})

  const pipeline = Object.entries(STATUS_CONFIG).map(([key, config]) => ({ key, ...config, count: grouped[key] || 0 })).filter(p => p.count > 0)
  const recentLeads = leads.slice(0, 5)

  return (
    <div className="space-y-4">
      {pipeline.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {pipeline.map(item => (
            <div key={item.key} className={`${item.bg} ${item.color} rounded-lg px-3 py-1.5 flex items-center gap-1.5`}>
              <span className="text-xs font-bold">{item.count}</span>
              <span className="text-[10px]">{item.label}</span>
            </div>
          ))}
        </div>
      )}
      {recentLeads.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-gray-800">
          {recentLeads.map((lead: any, i: number) => {
            const config = STATUS_CONFIG[lead.status] || STATUS_CONFIG.NEW
            return (
              <div key={lead.id} className="flex items-center justify-between py-2 px-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{lead.name}</p>
                  <p className="text-xs text-gray-400 truncate">{lead.courseInterested?.name || lead.email || '—'}</p>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${config.bg} ${config.color}`}>{config.label}</span>
              </div>
            )
          })}
        </div>
      )}
      {leads.length === 0 && <p className="text-sm text-gray-400 text-center py-6">No leads assigned yet</p>}
    </div>
  )
}

// ── Course Sales List ──
function CourseSalesList({ courseSales }: { courseSales: any[] }) {
  const maxRevenue = Math.max(...courseSales.map((c: any) => c.revenue), 1)

  if (courseSales.length === 0) return <p className="text-sm text-gray-400 text-center py-6">No course sales yet</p>

  return (
    <div className="space-y-3">
      {courseSales.slice(0, 5).map((course: any, i: number) => (
        <div key={course.courseId} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate flex-1">{course.courseName}</p>
            <p className="text-sm font-bold text-gray-900 dark:text-white ml-2 tabular-nums">{formatCurrency(course.revenue)}</p>
          </div>
          <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${(course.revenue / maxRevenue) * 100}%` }}
              transition={{ delay: 0.3 + i * 0.05, duration: 0.5 }}
              className="h-full bg-gradient-to-r from-orange-400 to-orange-500 rounded-full"
            />
          </div>
          <p className="text-[10px] text-gray-400">{course.category} • {course.totalSales} sale{course.totalSales !== 1 ? 's' : ''}</p>
        </div>
      ))}
    </div>
  )
}

// ── Recent Sales List ──
function RecentSalesList({
  sales,
  onDeleted,
  onEdit,
  onDeleteError,
}: {
  sales: any[]
  onDeleted: () => Promise<void> | void
  onEdit: (sale: SaleDeletionRecord) => void
  onDeleteError: (message: string) => void
}) {
  if (sales.length === 0) return <p className="text-sm text-gray-400 text-center py-6">No sales recorded yet</p>

  return (
    <div className="space-y-2.5">
      {sales.slice(0, 5).map((s: any) => {
        const isVerified = s.saleStatus === 'SUCCESS' || s.paymentStatus === 'PAID'
        return (
          <div key={s.id} className="flex items-center gap-3 py-2 border-b border-gray-50 dark:border-gray-800/60 last:border-0">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isVerified ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-amber-50 dark:bg-amber-900/20'}`}>
              {isVerified ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Clock className="w-4 h-4 text-amber-500" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{s.studentName || '—'}</p>
              <p className="text-[11px] text-gray-400 truncate">{s.courseName || '—'}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-gray-900 dark:text-white tabular-nums">{formatCurrency(Number(s.amount ?? s.paidAmount ?? 0))}</p>
              <div className="flex flex-col items-end gap-0.5">
                <span className={`text-[10px] font-semibold ${isVerified ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {isVerified ? 'Verified' : 'Pending Payment'}
                </span>
                <SaleDiscountBadge status={s.discountApprovalStatus} pct={s.discountPct} />
              </div>
            </div>
            <SaleDeleteAction
              sale={s}
              onDeleted={onDeleted}
              onEdit={onEdit}
              onError={onDeleteError}
              compact
            />
          </div>
        )
      })}
    </div>
  )
}

// ── Mini Calendar ──
function MiniCalendar() {
  const now = new Date()
  const monthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' })
  const today = now.getDate()
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay()

  const days: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) days.push(null)
  for (let i = 1; i <= daysInMonth; i++) days.push(i)

  const todayIndex = firstDay + today - 1
  const weekStart = todayIndex - (todayIndex % 7)
  const weekDays = days.slice(weekStart, weekStart + 7)

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-bold text-gray-900 dark:text-white">{monthName}</h3>
        <div className="flex gap-1">
          <button className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
            <ChevronLeft className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300" />
          </button>
          <button className="w-7 h-7 rounded-lg bg-gray-100 dark:bg-gray-800 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
            <ChevronRight className="w-3.5 h-3.5 text-gray-600 dark:text-gray-300" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
          <span key={d} className="text-[10px] font-semibold text-gray-400 uppercase py-1">{d}</span>
        ))}
        {weekDays.map((day, i) => (
          <div key={i} className={`w-8 h-8 mx-auto rounded-full flex items-center justify-center text-sm font-medium ${
            day === today ? 'bg-orange-500 text-white shadow-md shadow-orange-500/30' : day ? 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800' : ''
          }`}>
            {day || ''}
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Skeleton ──
function DashboardSkeleton() {
  return (
    <div className="p-6 lg:p-8 min-h-screen bg-[#f8f9fb] dark:bg-gray-950">
      <div className="h-8 w-48 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse mb-8" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {[1,2,3,4,5].map(i => <div key={i} className="h-28 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 animate-pulse" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-72 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 animate-pulse" />
        <div className="h-72 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 animate-pulse" />
      </div>
    </div>
  )
}

// ── Error ──
function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="p-6 min-h-screen flex items-center justify-center bg-[#f8f9fb] dark:bg-gray-950">
      <div className="text-center space-y-4 max-w-sm">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-50 dark:bg-red-900/20 flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">Something went wrong</h2>
        <p className="text-sm text-gray-500">{message}</p>
        <button onClick={onRetry} className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-semibold transition-colors">
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    </div>
  )
}

// ── Feedback Widget ──────────────────────────────────────────────────────────
function FeedbackWidget({ salespersonName }: { salespersonName: string }) {
  const [feedbacks, setFeedbacks] = useState<any[]>([])
  const [loading, setLoading]     = useState(true)
  const [unread, setUnread]       = useState(0)
  const [showToast, setShowToast] = useState(false)
  const [newFbName, setNewFbName] = useState('')

  useEffect(() => {
    async function load() {
      try {
        const res = await authFetch(`/feedback/my?pocName=${encodeURIComponent(salespersonName)}`)
        const data = await res.json()
        if (data.success) {
          setFeedbacks(data.feedbacks || [])
          setUnread((data.feedbacks || []).filter((f: any) => !f.readByPoc).length)
        }
      } catch { /* table may not exist yet */ }
      finally { setLoading(false) }
    }
    if (salespersonName) load()
  }, [salespersonName])

  // Realtime — new feedback notification (poll every 30s as Supabase may be unavailable)
  useEffect(() => {
    if (!salespersonName) return
    const interval = setInterval(async () => {
      try {
        const res = await authFetch(`/feedback/my?pocName=${encodeURIComponent(salespersonName)}`)
        const data = await res.json()
        if (data.success && data.feedbacks) {
          const newUnread = data.feedbacks.filter((f: any) => !f.readByPoc).length
          if (newUnread > unread) {
            const newest = data.feedbacks[0]
            setNewFbName(newest?.studentName || '')
            setShowToast(true)
            setTimeout(() => setShowToast(false), 5000)
          }
          setFeedbacks(data.feedbacks.slice(0, 5))
          setUnread(newUnread)
        }
      } catch { /* ignore */ }
    }, 30000)
    return () => clearInterval(interval)
  }, [salespersonName, unread])

  const avg = feedbacks.length
    ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1)
    : null

  const ratingColor = avg
    ? Number(avg) >= 4 ? 'text-green-600' : Number(avg) >= 3 ? 'text-yellow-600' : 'text-red-500'
    : 'text-gray-400'

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
      className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 relative overflow-hidden">

      {/* New feedback toast */}
      {showToast && (
        <div className="absolute top-3 right-3 left-3 z-10 bg-yellow-50 border border-yellow-200 rounded-xl px-3 py-2 flex items-center gap-2 shadow-md animate-pulse">
          <Star className="w-4 h-4 text-yellow-500 fill-yellow-400 flex-shrink-0" />
          <p className="text-xs font-semibold text-yellow-800">New feedback from Operations on <strong>{newFbName}</strong>!</p>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">My Feedback</h3>
          {unread > 0 && (
            <span className="w-5 h-5 bg-orange-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
              {unread}
            </span>
          )}
        </div>
        <Link href="/feedback" className="text-xs text-orange-500 hover:text-orange-600 font-semibold flex items-center gap-0.5">
          View all →
        </Link>
      </div>

      {loading ? (
        <div className="flex justify-center py-6"><RefreshCw className="w-5 h-5 animate-spin text-orange-400" /></div>
      ) : feedbacks.length === 0 ? (
        <div className="text-center py-6">
          <Star className="w-10 h-10 mx-auto text-gray-200 mb-2" />
          <p className="text-sm text-gray-400">No feedback yet.</p>
          <p className="text-xs text-gray-400 mt-0.5">Operations team will rate your student conversions.</p>
        </div>
      ) : (
        <>
          {/* Avg rating summary */}
          <div className="bg-gradient-to-br from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl p-3 mb-4 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wide">Avg Rating</p>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-2xl font-black ${ratingColor}`}>{avg}</span>
                <div className="flex gap-0.5">
                  {[1,2,3,4,5].map(s => (
                    <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(Number(avg)) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                  ))}
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-gray-500 font-medium uppercase tracking-wide">Total</p>
              <p className="text-2xl font-black text-gray-800 dark:text-white mt-0.5">{feedbacks.length}</p>
            </div>
          </div>

          {/* Latest 3 feedbacks */}
          <div className="space-y-2.5">
            {feedbacks.slice(0, 3).map((f: any) => (
              <div key={f.id} className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors ${
                !f.read_by_poc ? 'bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800' : 'bg-gray-50 dark:bg-gray-800 border-gray-100 dark:border-gray-700'
              }`}>
                <div className="flex-shrink-0 mt-0.5">
                  <div className="w-7 h-7 rounded-lg bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 flex items-center justify-center shadow-sm">
                    <span className="text-xs font-bold text-gray-600 dark:text-gray-300">
                      {f.student_name?.split(' ').map((n: string) => n[0]).join('').slice(0,2).toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">{f.student_name}</p>
                    <div className="flex gap-0.5 flex-shrink-0">
                      {[1,2,3,4,5].map(s => (
                        <Star key={s} className={`w-2.5 h-2.5 ${s <= f.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                      ))}
                    </div>
                  </div>
                  {f.feedback_text && (
                    <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-1 italic">"{f.feedback_text}"</p>
                  )}
                  <p className="text-[9px] text-gray-400 mt-0.5">{f.category} · {new Date(f.created_at).toLocaleDateString('en-IN', { day:'numeric', month:'short' })}</p>
                </div>
                {!f.read_by_poc && (
                  <div className="w-2 h-2 bg-orange-500 rounded-full flex-shrink-0 mt-1" />
                )}
              </div>
            ))}
          </div>

          <Link href="/feedback"
            className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-bold transition-colors">
            <Star className="w-3.5 h-3.5 fill-orange-400 text-orange-400" />
            See all feedback &amp; ratings
          </Link>
        </>
      )}
    </motion.div>
  )
}
