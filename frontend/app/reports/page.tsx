"use client"

import React, { useState, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToastContainer, useToast } from '@/components/ui/toast'
import { BarChart3, Download, TrendingUp, Users, DollarSign, FileText, Calendar, Loader2, RefreshCw, AlertCircle } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { adminApi } from '@/lib/admin-api'
import type { AdminDashboardData, RecentTransaction } from '@/lib/admin-api'

const REPORT_DEFS = [
  { title: 'Revenue Report',     description: 'Team-wise and total revenue analysis',      icon: DollarSign, color: 'from-green-500 to-teal-600',   type: 'Financial', key: 'revenue' },
  { title: 'Sales Performance',  description: 'Sales member and team performance metrics', icon: TrendingUp,  color: 'from-blue-500 to-indigo-600',  type: 'Sales',     key: 'sales' },
  { title: 'Enrollment Report',  description: 'Student enrollment and course data',        icon: Users,       color: 'from-purple-500 to-pink-600',  type: 'Academic',  key: 'enrollments' },
  { title: 'Payments Report',    description: 'Recent transactions and payment status',    icon: BarChart3,   color: 'from-orange-500 to-red-600',   type: 'Financial', key: 'payments' },
]

export default function ReportsPage() {
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null)
  const [payments, setPayments] = useState<RecentTransaction[]>([])
  const [enrollments, setEnrollments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [generating, setGenerating] = useState<string | null>(null)
  const [generated, setGenerated] = useState<Record<string, string>>({})
  const [filterType, setFilterType] = useState('All')
  const [monthFilter, setMonthFilter] = useState('')
  const { toasts, addToast, removeToast } = useToast()

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const q = monthFilter ? `?month=${monthFilter}` : ''
      const [dash, pay, enroll] = await Promise.all([
        adminApi<AdminDashboardData>(`/dashboard${q}`),
        adminApi<{ success: boolean; payments: RecentTransaction[] }>(`/payments${q}`),
        adminApi<{ success: boolean; enrollments: any[] }>('/enrollments'),
      ])
      setDashboard(dash)
      setPayments(pay.payments ?? [])
      setEnrollments(enroll.enrollments ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load report data')
    } finally {
      setLoading(false)
    }
  }, [monthFilter])

  useEffect(() => { void load() }, [load])

  const s = dashboard?.summary

  function buildCSV(key: string): string {
    if (key === 'revenue') {
      const rows = [['Team', 'Team Leader', 'Revenue (₹)', 'Pending (₹)', 'Total Sales', 'Total Enrollments']]
      ;(dashboard?.teamWiseRevenue ?? []).forEach(t =>
        rows.push([t.teamName, t.teamLeader ?? '', t.revenue.toString(), t.pendingAmount.toString(), t.totalSales.toString(), t.totalEnrollments.toString()])
      )
      return rows.map(r => r.join(',')).join('\n')
    }
    if (key === 'sales') {
      const rows = [['Name', 'Team', 'Revenue (₹)', 'Sales Count']]
      ;(dashboard?.topPerformingSalesMembers ?? []).forEach(m =>
        rows.push([m.name, m.teamName ?? '', m.revenue.toString(), m.salesCount.toString()])
      )
      return rows.map(r => r.join(',')).join('\n')
    }
    if (key === 'enrollments') {
      const rows = [['Student', 'Email', 'Mobile', 'Course', 'Category', 'Salesperson', 'Team', 'Total Fee (₹)', 'Paid (₹)', 'Pending (₹)', 'Status', 'Date']]
      enrollments.forEach(e =>
        rows.push([
          e.studentName ?? '', e.studentEmail ?? '', e.studentMobile ?? '',
          e.courseName ?? '', e.courseCategory ?? '',
          e.salespersonName ?? '', e.teamName ?? '',
          e.totalCourseFee?.toString() ?? '0', e.paidAmount?.toString() ?? '0', e.pendingAmount?.toString() ?? '0',
          e.paymentStatus ?? '',
          e.enrollmentDate ? new Date(e.enrollmentDate).toLocaleDateString('en-IN') : '',
        ])
      )
      return rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    }
    if (key === 'payments') {
      const rows = [['Student', 'Course', 'Salesperson', 'Team', 'Amount Paid (₹)', 'Mode', 'Status', 'Due Amount (₹)', 'Due Date', 'Paid At', 'Created']]
      payments.forEach(p =>
        rows.push([
          p.studentName ?? '', p.courseName ?? '', p.salespersonName ?? '', p.teamName ?? '',
          p.amountPaid.toString(), p.paymentMode, p.paymentStatus,
          p.dueAmount.toString(), p.dueDate ? new Date(p.dueDate).toLocaleDateString('en-IN') : '',
          p.paidAt ? new Date(p.paidAt).toLocaleDateString('en-IN') : '',
          new Date(p.createdAt).toLocaleDateString('en-IN'),
        ])
      )
      return rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    }
    return ''
  }

  async function handleGenerate(key: string, title: string) {
    if (loading) return
    setGenerating(key)
    addToast({ title: 'Preparing Report', description: `Building ${title}…`, type: 'info', duration: 2000 })
    await new Promise(r => setTimeout(r, 600))
    const ts = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    setGenerated(p => ({ ...p, [key]: ts }))
    setGenerating(null)
    addToast({ title: 'Report Ready', description: `${title} ready — click Download to export CSV`, type: 'success' })
  }

  function handleDownload(key: string, title: string) {
    const csv = buildCSV(key)
    if (!csv) { addToast({ title: 'No Data', description: 'Nothing to export for this report.', type: 'error' }); return }
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${key}-report-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    addToast({ title: 'Downloaded', description: `${title} exported as CSV.`, type: 'success' })
  }

  const types = ['All', 'Financial', 'Sales', 'Academic']
  const filteredReports = filterType === 'All' ? REPORT_DEFS : REPORT_DEFS.filter(r => r.type === filterType)

  const summaryStats = [
    { label: 'Total Revenue',    value: loading ? '…' : formatCurrency(s?.totalRevenue ?? 0),      color: 'text-green-600' },
    { label: 'Total Students',   value: loading ? '…' : (s?.totalStudents ?? 0).toLocaleString(),   color: 'text-blue-600' },
    { label: 'Total Sales',      value: loading ? '…' : (s?.totalSales ?? 0).toLocaleString(),      color: 'text-purple-600' },
    { label: 'Pending Payments', value: loading ? '…' : formatCurrency(s?.pendingAmount ?? 0),      color: 'text-orange-600' },
  ]

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Reports & Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">Live data from Supabase — generate and export CSV reports.</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
            <span className="text-xs font-bold text-gray-500">Month:</span>
            <input type="month" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent" />
            {monthFilter && <button onClick={() => setMonthFilter('')} className="text-xs font-bold text-orange-600 hover:text-orange-800">× All</button>}
          </div>
          <div className="flex gap-2">
            {types.map(t => (
              <Badge key={t} variant={filterType === t ? 'default' : 'outline'} className="cursor-pointer" onClick={() => setFilterType(t)}>{t}</Badge>
            ))}
          </div>
          <Button variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh
          </Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => REPORT_DEFS.forEach(r => handleDownload(r.key, r.title))} disabled={loading}>
            <FileText className="h-4 w-4 mr-2" />Export All
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />{error}
          <button onClick={() => void load()} className="ml-auto underline">Retry</button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryStats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
              <CardContent className="p-5 text-center">
                <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                <p className="text-xs font-semibold text-gray-500 mt-1 uppercase tracking-wide">{s.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredReports.map((report, index) => (
          <motion.div key={report.key} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.1 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-xl transition-all duration-300 group">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-xl bg-gradient-to-br ${report.color} shadow-lg group-hover:scale-110 transition-transform`}>
                      <report.icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg font-semibold text-gray-900 dark:text-white">{report.title}</CardTitle>
                      <p className="text-sm text-gray-500 mt-0.5">{report.description}</p>
                    </div>
                  </div>
                  <Badge variant="outline">{report.type}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Calendar className="h-4 w-4" />
                    <span>{generated[report.key] ? `Generated at ${generated[report.key]}` : 'Not yet generated'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => handleDownload(report.key, report.title)} disabled={!generated[report.key] || loading}>
                      <Download className="h-4 w-4 mr-2" />Download
                    </Button>
                    <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => handleGenerate(report.key, report.title)} disabled={generating === report.key || loading}>
                      {generating === report.key ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                      {generating === report.key ? 'Building…' : 'Generate'}
                    </Button>
                  </div>
                </div>
                {generated[report.key] && (
                  <div className="mt-3 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-xl flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-sm text-green-700 dark:text-green-300 font-semibold">Report ready — click Download to export CSV</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
