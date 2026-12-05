"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { TrendingUp, DollarSign, ShoppingCart, Users, Download, RefreshCw, Trophy, Target, BookOpen, Loader2, AlertCircle, Plus, Clock } from 'lucide-react'
import { SaleDeleteAction, SaleDiscountBadge } from '@/components/employee-dashboard/sale-delete-action'
import { CancelledSalesPanel } from '@/components/employee-dashboard/cancelled-sales-panel'
import { DiscountApprovalsPanel } from '@/components/payments/discount-approvals-panel'
import { AuditLogPanel } from '@/components/admin/audit-log-panel'
import type { SaleDeletionRecord } from '@/lib/sales-api'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { formatCurrency, getInitials } from '@/lib/utils'
import { getAuthRole, authFetch } from '@/lib/auth'
import { TLSales } from '@/components/tl'
import { adminApi } from '@/lib/admin-api'
import type { AdminDashboardData } from '@/lib/admin-api'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import { SalesRecordsPanel } from '@/components/sales/sales-records-panel'

// ── Employee Sales view (team member role) ────────────────────────────────────
function EmployeeSales() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAddSale, setShowAddSale] = useState(false)
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const [cancelledRefresh, setCancelledRefresh] = useState(0)
  const [deleteError, setDeleteError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await authFetch('/sales/dashboard')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load')
      setData(json)
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed to load') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])

  if (loading) return <div className="flex items-center justify-center py-20"><AdyapanLoader message="Loading sales" /></div>
  if (error) return (
    <div className="p-6">
      <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
        <button onClick={() => void load()} className="ml-auto underline">Retry</button>
      </div>
    </div>
  )

  const s = data?.summary
  const stats = [
    { label: 'Verified Revenue', value: formatCurrency(s?.ownRevenue ?? 0), icon: DollarSign, color: 'from-emerald-500 to-teal-600' },
    { label: 'Verified Sales', value: s?.verifiedSalesCount ?? s?.ownSales ?? 0, icon: ShoppingCart, color: 'from-blue-500 to-indigo-600' },
    { label: 'Pending Approval', value: s?.pendingSalesCount ?? 0, icon: Clock, color: 'from-amber-500 to-orange-600' },
    { label: 'Students Added', value: s?.ownConvertedStudents ?? 0, icon: Users, color: 'from-purple-500 to-violet-600' },
  ]
  const salesRows = data?.recentSales || data?.enrolledStudents || []

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">My Sales</h1>
          <p className="text-sm text-gray-500 mt-0.5">Record new deals and track verified vs pending payment confirmation.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowAddSale(true)} className="bg-orange-500 hover:bg-orange-600 text-white">
            <Plus className="h-4 w-4 mr-2" />Add Sale
          </Button>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(stat => (
          <div key={stat.label} className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4">
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center flex-shrink-0`}>
              <stat.icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">{stat.label}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Sales */}
      {salesRows.length > 0 && (
        <Card className="border border-gray-200 dark:border-gray-800">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <CardTitle className="text-base font-bold">My Recorded Sales</CardTitle>
            {deleteError && (
              <span className="text-xs font-medium text-red-600 dark:text-red-400">{deleteError}</span>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50 dark:bg-gray-800/60">
                  {['Student', 'Course', 'Deal Amount', 'Paid', 'Approval Status', 'Action'].map(h => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold text-gray-400 uppercase ${h === 'Action' ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {salesRows.slice(0, 20).map((e: any) => {
                    const isVerified = e.saleStatus === 'SUCCESS' || e.paymentStatus === 'PAID'
                    return (
                      <tr key={e.id} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50/60 dark:hover:bg-gray-800/40">
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{e.studentName}</td>
                        <td className="px-4 py-3 text-gray-500">{e.courseName}</td>
                        <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-200">{formatCurrency(Number(e.amount ?? e.totalCourseFee ?? 0))}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-600">{formatCurrency(Number(e.paidAmount ?? 0))}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col items-start gap-1">
                            <Badge className={`text-[10px] border-0 ${isVerified ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                              {isVerified ? 'Verified' : 'Pending Payment'}
                            </Badge>
                            <SaleDiscountBadge status={e.discountApprovalStatus} pct={e.discountPct} />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <SaleDeleteAction
                            sale={e}
                            onDeleted={async () => { setCancelledRefresh(k => k + 1); await load() }}
                            onEdit={setEditingSale}
                            onError={setDeleteError}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {salesRows.length === 0 && (
        <div className="bg-white dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-12 text-center">
          <ShoppingCart className="h-10 w-10 text-gray-300 mx-auto mb-3" />
          <p className="font-semibold text-gray-900 dark:text-white mb-1">No sales yet</p>
          <p className="text-sm text-gray-500">Use + Add Sale above when you close a new student deal.</p>
        </div>
      )}

      <CancelledSalesPanel onRestored={load} refreshKey={cancelledRefresh} />

      <AddSaleModal
        open={showAddSale || Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => { setShowAddSale(false); setEditingSale(null) }}
        onSuccess={() => { setCancelledRefresh(k => k + 1); void load() }}
      />
    </div>
  )
}

// ── Sales trend chart ──
function SalesChart({ data }: { data: { month: string; revenue: number; sales: number }[] }) {
  const [RC, setRC] = useState<any>(null)
  useEffect(() => { import('recharts').then(r => setRC(r)) }, [])
  if (!RC) return <div className="h-full w-full bg-gray-100 rounded-xl animate-pulse" />
  const { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } = RC
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="gradSales" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#f97316" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#6B7280', fontSize: 11 }} />
        <Tooltip contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px' }} formatter={(v: any, name: string) => [name === 'Revenue' ? formatCurrency(v) : v, name]} />
        <Area type="monotone" dataKey="revenue" stroke="#7C3AED" strokeWidth={3} fill="url(#gradRev)" name="Revenue" />
        <Area type="monotone" dataKey="sales" stroke="#f97316" strokeWidth={2} fill="url(#gradSales)" name="Sales Count" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

// ── Course pie chart ──
function CourseChart({ data }: { data: { name: string; revenue: number; fill: string }[] }) {
  const [RC, setRC] = useState<any>(null)
  useEffect(() => { import('recharts').then(r => setRC(r)) }, [])
  if (!RC) return <div className="h-full w-full bg-gray-100 rounded-xl animate-pulse" />
  const { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } = RC
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={55} outerRadius={110} paddingAngle={4} dataKey="revenue">
          {data.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
        </Pie>
        <Tooltip formatter={(v: any) => [formatCurrency(v), 'Revenue']} contentStyle={{ backgroundColor: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px' }} />
      </PieChart>
    </ResponsiveContainer>
  )
}

const CHART_COLORS = ['#7C3AED', '#3B82F6', '#10B981', '#F59E0B', '#f97316', '#EF4444', '#06B6D4', '#8B5CF6']

function ManagerSales() {
  const [summary, setSummary] = useState({ totalRevenue: 0, totalPending: 0, totalEnrollments: 0, totalStudents: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const q = monthFilter ? `?month=${monthFilter}` : ''
      const res = await authFetch(`/manager/dashboard${q}`)
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to load manager sales')
      setSummary({
        totalRevenue: Number(data.summary?.totalRevenue || 0),
        totalPending: Number(data.summary?.totalPending || 0),
        totalEnrollments: Number(data.summary?.totalEnrollments || 0),
        totalStudents: Number(data.summary?.totalStudents || 0),
      })
      setRefreshTick(k => k + 1)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load manager sales')
    } finally {
      setLoading(false)
    }
  }, [monthFilter])

  useEffect(() => { void load() }, [load])

  const stats = [
    { label: 'Total Revenue', value: loading ? '…' : formatCurrency(summary.totalRevenue), icon: DollarSign, color: 'from-emerald-500 to-teal-600' },
    { label: 'Pending Amount', value: loading ? '…' : formatCurrency(summary.totalPending), icon: Clock, color: 'from-amber-500 to-orange-600' },
    { label: 'Total Sales', value: loading ? '…' : summary.totalEnrollments.toLocaleString(), icon: ShoppingCart, color: 'from-blue-500 to-indigo-600' },
    { label: 'Students', value: loading ? '…' : summary.totalStudents.toLocaleString(), icon: Users, color: 'from-purple-500 to-violet-600' },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Team Sales</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage and edit pending sales across your teams.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
            <span className="text-xs font-bold text-gray-500">Month:</span>
            <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent" />
            {monthFilter && <button onClick={() => setMonthFilter('')} className="text-xs font-bold text-orange-600 hover:text-orange-800">× All</button>}
          </div>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
          <button onClick={() => void load()} className="ml-auto underline">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(stat => (
          <div key={stat.label} className="flex items-center gap-3 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4">
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center flex-shrink-0`}>
              <stat.icon className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wide">{stat.label}</p>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <SalesRecordsPanel
        title="Team Sales Records"
        subtitle="Edit or cancel pending sales before payment verification."
        month={monthFilter || undefined}
        refreshKey={refreshTick}
        onMutated={load}
      />

      <DiscountApprovalsPanel onDecision={load} />
      <CancelledSalesPanel onRestored={load} />
      <AuditLogPanel />
    </div>
  )
}

export default function SalesPage() {
  const role = getAuthRole()

  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [monthFilter, setMonthFilter] = useState('')

  const load = useCallback(async () => {
    if (role === 'teamlead' || role === 'teammember' || role === 'manager') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const query = monthFilter ? `?month=${monthFilter}` : ''
      const data = await adminApi<AdminDashboardData>(`/dashboard${query}`)
      setDashboard(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load sales data')
    } finally {
      setLoading(false)
    }
  }, [monthFilter, role])

  useEffect(() => { void load() }, [load])

  if (role === 'teamlead') return <TLSales />
  if (role === 'teammember') return <EmployeeSales />
  if (role === 'manager') return <ManagerSales />

  const s = dashboard?.summary
  const totalSales = s?.totalSales ?? 0
  const totalRevenue = s?.totalRevenue ?? 0
  const totalEnrollments = s?.totalEnrollments ?? 0
  const avgDealSize = totalSales > 0 ? totalRevenue / totalSales : 0

  const stats = [
    { title: 'Total Sales', value: loading ? '…' : totalSales.toLocaleString(), icon: ShoppingCart, color: 'from-blue-500 to-indigo-600' },
    { title: 'Total Revenue', value: loading ? '…' : formatCurrency(totalRevenue), icon: DollarSign, color: 'from-green-500 to-teal-600' },
    { title: 'Avg. Deal Size', value: loading ? '…' : formatCurrency(avgDealSize), icon: Target, color: 'from-purple-500 to-pink-600' },
    { title: 'Total Enrollments', value: loading ? '…' : totalEnrollments.toLocaleString(), icon: TrendingUp, color: 'from-orange-500 to-red-600' },
  ]

  // Build per-team monthly-style chart data from teamWiseRevenue
  const teamChartData = (dashboard?.teamWiseRevenue ?? []).slice(0, 12).map(t => ({
    month: t.teamName.replace('Team ', ''),
    revenue: t.revenue,
    sales: t.totalSales,
  }))

  // Course performance from courseWiseSales
  const courseChartData = (dashboard?.courseWiseSales ?? []).slice(0, 8).map((c, i) => ({
    name: c.courseName.split(' ').slice(0, 2).join(' '),
    revenue: c.revenue,
    fill: CHART_COLORS[i % CHART_COLORS.length],
  }))

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Sales Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Live sales data from Supabase.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
            <span className="text-xs font-bold text-gray-500">Month:</span>
            <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent" />
            {monthFilter && <button onClick={() => setMonthFilter('')} className="text-xs font-bold text-orange-600 hover:text-orange-800">× All</button>}
          </div>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
          <button onClick={() => void load()} className="ml-auto underline">Retry</button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">{stat.title}</p>
                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white mt-1 sm:mt-2">{stat.value}</p>
                  </div>
                  <div className={`p-2 sm:p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}>
                    <stat.icon className="h-4 w-4 sm:h-6 sm:w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <AdyapanLoader message="Loading sales" />
        </div>
      ) : (
        <>
          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl font-semibold">Team Revenue Overview</CardTitle>
                  <Badge variant="outline">By Team</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  {teamChartData.length > 0 ? (
                    <SalesChart data={teamChartData} />
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-400 text-sm">No team data yet</div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardHeader>
                <CardTitle className="text-xl font-semibold">Course Revenue Share</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  {courseChartData.length > 0 ? (
                    <CourseChart data={courseChartData} />
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-400 text-sm">No course data yet</div>
                  )}
                </div>
                {courseChartData.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {courseChartData.map((c, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: c.fill }} />
                        <span className="text-xs text-gray-600 dark:text-gray-400 truncate">{c.name}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Top Performers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardHeader>
                <CardTitle className="text-xl font-semibold flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  Top Performing Courses
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(dashboard?.courseWiseSales ?? []).length === 0 ? (
                  <p className="text-sm text-gray-400 py-4 text-center">No course sales data yet</p>
                ) : (
                  <div className="space-y-3">
                    {(dashboard?.courseWiseSales ?? []).slice(0, 5).map((course, i) => (
                      <motion.div key={course.courseId} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-purple-600 rounded-lg flex items-center justify-center">
                              <BookOpen className="h-5 w-5 text-white" />
                            </div>
                            <Badge variant="outline" className="absolute -top-1 -right-1 text-xs w-5 h-5 p-0 flex items-center justify-center">{i + 1}</Badge>
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 dark:text-white text-sm truncate max-w-[160px]">{course.courseName}</p>
                            <p className="text-xs text-gray-500">{course.totalSales} sales · {course.category}</p>
                          </div>
                        </div>
                        <p className="font-bold text-green-600">{formatCurrency(course.revenue)}</p>
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardHeader>
                <CardTitle className="text-xl font-semibold flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-500" />
                  Top Sales Members
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(dashboard?.topPerformingSalesMembers ?? []).length === 0 ? (
                  <p className="text-sm text-gray-400 py-4 text-center">No sales member data yet</p>
                ) : (
                  <div className="space-y-3">
                    {(dashboard?.topPerformingSalesMembers ?? []).slice(0, 5).map((member, i) => (
                      <motion.div key={member.salespersonId} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
                        className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <Avatar className="h-10 w-10">
                              <AvatarFallback className="bg-orange-100 text-orange-700 font-semibold text-xs">{getInitials(member.name)}</AvatarFallback>
                            </Avatar>
                            <Badge variant="outline" className="absolute -top-1 -right-1 text-xs w-5 h-5 p-0 flex items-center justify-center">{i + 1}</Badge>
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900 dark:text-white text-sm">{member.name}</p>
                            <p className="text-xs text-gray-500">{member.teamName ?? 'Unassigned'} · {member.salesCount} sales</p>
                          </div>
                        </div>
                        <p className="font-bold text-green-600">{formatCurrency(member.revenue)}</p>
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Team Performance Table */}
          {(dashboard?.teamWiseRevenue ?? []).length > 0 && (
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardHeader>
                <CardTitle className="text-xl font-semibold">Team Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 dark:border-gray-800">
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Team</th>
                        <th className="text-left py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Team Leader</th>
                        <th className="text-right py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Revenue</th>
                        <th className="text-right py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Pending</th>
                        <th className="text-right py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Sales</th>
                        <th className="text-right py-3 px-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Enrollments</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dashboard?.teamWiseRevenue ?? []).map((team, i) => (
                        <tr key={team.teamId} className="border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/40 transition-colors">
                          <td className="py-3 px-4 font-semibold text-gray-900 dark:text-white">{team.teamName}</td>
                          <td className="py-3 px-4 text-gray-500">{team.teamLeader ?? '—'}</td>
                          <td className="py-3 px-4 text-right font-semibold text-green-600">{formatCurrency(team.revenue)}</td>
                          <td className="py-3 px-4 text-right text-amber-600">{formatCurrency(team.pendingAmount)}</td>
                          <td className="py-3 px-4 text-right text-gray-700 dark:text-gray-300">{team.totalSales}</td>
                          <td className="py-3 px-4 text-right text-gray-700 dark:text-gray-300">{team.totalEnrollments}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          <SalesRecordsPanel
            title="Recent Sales Records"
            subtitle="Edit or cancel pending sales before payment verification."
            month={monthFilter || undefined}
            limit={100}
            onMutated={load}
          />

          <DiscountApprovalsPanel onDecision={load} />
          <CancelledSalesPanel onRestored={load} />
          <AuditLogPanel />
        </>
      )}
    </div>
  )
}
