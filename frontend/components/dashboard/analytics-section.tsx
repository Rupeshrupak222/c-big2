"use client"

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  CalendarDays, Filter, Download, TrendingUp, TrendingDown,
  FileDown, Sliders, X, ChevronDown
} from 'lucide-react'
import { mockAnalyticsData } from '@/data/mock-data'
import { formatCurrency } from '@/lib/utils'
import { useToast, ToastContainer } from '@/components/ui/toast'
import type { AdminDashboardData } from '@/lib/admin-api'

// ── Types ────────────────────────────────────────────────────────────────────
type TabKey     = 'revenue' | 'sales' | 'students' | 'payments'
type TimeKey    = 'daily' | 'weekly' | 'monthly' | 'yearly'
type DateRange  = { key: string; label: string }
type ChartPoint = { x: string; y: number; y2?: number }

// ── Config ───────────────────────────────────────────────────────────────────
const TABS: { key: TabKey; label: string; color: string; gradFrom: string; gradTo: string }[] = [
  { key: 'revenue',  label: 'Revenue',  color: '#f97316', gradFrom: '#fb923c', gradTo: '#fed7aa' },
  { key: 'sales',    label: 'Sales',    color: '#3b82f6', gradFrom: '#60a5fa', gradTo: '#dbeafe' },
  { key: 'students', label: 'Students', color: '#10b981', gradFrom: '#34d399', gradTo: '#d1fae5' },
  { key: 'payments', label: 'Payments', color: '#a855f7', gradFrom: '#c084fc', gradTo: '#f3e8ff' },
]

const TIME_RANGES: { key: TimeKey; label: string }[] = [
  { key: 'daily',   label: 'Daily' },
  { key: 'weekly',  label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly',  label: 'Yearly' },
]

const DATE_OPTIONS: DateRange[] = [
  { key: 'last7days',    label: 'Last 7 days' },
  { key: 'last30days',   label: 'Last 30 days' },
  { key: 'last3months',  label: 'Last 3 months' },
  { key: 'last6months',  label: 'Last 6 months' },
  { key: 'last12months', label: 'Last 12 months' },
  { key: 'thisyear',     label: 'This year' },
  { key: 'lastyear',     label: 'Last year' },
]

const FILTER_OPTIONS = [
  { key: 'showTrends',     label: 'Trend Lines' },
  { key: 'showComparison', label: 'Comparison' },
  { key: 'showProjection', label: 'Projection' },
  { key: 'smoothData',     label: 'Smooth' },
]

// ── SVG Area Chart ───────────────────────────────────────────────────────────
function AreaChart({
  data, color, gradFrom, gradTo, id, format, timeRange
}: {
  data: ChartPoint[]
  color: string
  gradFrom: string
  gradTo: string
  id: string
  format: 'currency' | 'number'
  timeRange: TimeKey
}) {
  const W = 800; const H = 220
  const PAD = { top: 20, right: 20, bottom: 36, left: 56 }
  const IW = W - PAD.left - PAD.right
  const IH = H - PAD.top - PAD.bottom

  // Generate x labels based on time range
  const xLabels = data.map(d => d.x)

  const values  = data.map(d => d.y)
  const values2 = data.map(d => d.y2 ?? 0)
  const allVals = [...values, ...(data[0]?.y2 !== undefined ? values2 : [])]
  const minV    = 0
  const maxV    = Math.max(...allVals) * 1.12 || 1

  function px(i: number) { return PAD.left + (data.length > 1 ? (i / (data.length - 1)) * IW : IW / 2) }
  function py(v: number) { return PAD.top + IH - ((v - minV) / (maxV - minV)) * IH }

  function curvePath(vals: number[]) {
    if (vals.length === 0) return ''
    return vals.reduce((acc, v, i) => {
      const x = px(i); const y = py(v)
      if (i === 0) return `M${x},${y}`
      const px0 = px(i - 1); const py0 = py(vals[i - 1])
      const cpx = (px0 + x) / 2
      return `${acc} C${cpx},${py0} ${cpx},${y} ${x},${y}`
    }, '')
  }

  const line1  = curvePath(values)
  const area1  = line1 ? `${line1} L${px(data.length - 1)},${PAD.top + IH} L${PAD.left},${PAD.top + IH} Z` : ''
  const line2  = data[0]?.y2 !== undefined ? curvePath(values2) : ''
  const area2  = line2 ? `${line2} L${px(data.length - 1)},${PAD.top + IH} L${PAD.left},${PAD.top + IH} Z` : ''

  // Y axis ticks
  const yTicks = 5
  const yStep  = (maxV - minV) / yTicks
  function fmtY(v: number) {
    if (format === 'currency') {
      if (v >= 10000000) return `₹${(v / 10000000).toFixed(0)}Cr`
      if (v >= 100000)   return `₹${(v / 100000).toFixed(0)}L`
      if (v >= 1000)     return `₹${(v / 1000).toFixed(0)}K`
      return `₹${v}`
    }
    if (v >= 1000) return `${(v / 1000).toFixed(0)}K`
    return v.toFixed(0)
  }

  // Show subset of x labels to avoid crowding
  const showEvery = Math.max(1, Math.floor(data.length / 8))

  return (
    <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id={`ag1-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={gradFrom} stopOpacity={0.45} />
          <stop offset="100%" stopColor={gradTo}   stopOpacity={0.02} />
        </linearGradient>
        <linearGradient id={`ag2-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={color}  stopOpacity={0.25} />
          <stop offset="100%" stopColor={gradTo} stopOpacity={0.02} />
        </linearGradient>
      </defs>

      {/* Y grid + labels */}
      {Array.from({ length: yTicks + 1 }).map((_, i) => {
        const v = minV + yStep * i
        const y = py(v)
        return (
          <g key={i}>
            <line x1={PAD.left} y1={y} x2={PAD.left + IW} y2={y}
              stroke="currentColor" strokeWidth={1} className="text-gray-200 dark:text-gray-600" />
            <text x={PAD.left - 6} y={y + 4} textAnchor="end"
              fontSize={11} className="fill-gray-400 dark:fill-gray-400">{fmtY(v)}</text>
          </g>
        )
      })}

      {/* Area + line 1 (main) */}
      <path d={area1} fill={`url(#ag1-${id})`} />
      <path d={line1} fill="none" stroke={color} strokeWidth={2.5}
        strokeLinecap="round" strokeLinejoin="round" />

      {/* Area + line 2 (secondary / comparison) */}
      {area2 && (
        <>
          <path d={area2} fill={`url(#ag2-${id})`} />
          <path d={line2} fill="none" stroke={color} strokeWidth={1.8}
            strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.55} strokeDasharray="5 3" />
        </>
      )}

      {/* Dots + hover tooltip targets */}
      {values.map((v, i) => (
        <circle key={i} cx={px(i)} cy={py(v)} r={4.5}
          fill={color} className="stroke-white dark:stroke-gray-800" strokeWidth={2} />
      ))}
      {values2.length > 0 && values2.map((v, i) => v > 0 && (
        <circle key={i} cx={px(i)} cy={py(v)} r={3}
          fill={color} className="stroke-white dark:stroke-gray-800" strokeWidth={1.5} fillOpacity={0.6} />
      ))}

      {/* X axis labels */}
      {xLabels.map((label, i) => (
        i % showEvery === 0 && (
          <text key={i} x={px(i)} y={H - 6} textAnchor="middle"
            fontSize={11} className="fill-gray-400 dark:fill-gray-400">{label}</text>
        )
      ))}
    </svg>
  )
}

// ── Dropdown ─────────────────────────────────────────────────────────────────
function DropDown({ label, options, value, onChange }: {
  label: string; options: DateRange[]; value: string; onChange: (k: string) => void
}) {
  const [open, setOpen] = useState(false)
  const display = options.find(o => o.key === value)?.label ?? label
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 h-8 px-3 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-orange-300 transition-all"
      >
        <CalendarDays className="w-3.5 h-3.5 text-gray-400" />
        {display}
        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 min-w-[170px] py-1">
          {options.map(o => (
            <button key={o.key} onClick={() => { onChange(o.key); setOpen(false) }}
              className={`w-full text-left px-4 py-2 text-sm transition-colors hover:bg-orange-50 dark:hover:bg-gray-700 hover:text-orange-700 dark:hover:text-orange-400 ${value === o.key ? 'bg-orange-50 dark:bg-gray-700 text-orange-700 dark:text-orange-400 font-semibold' : 'text-gray-700 dark:text-gray-300'}`}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Filter dropdown ───────────────────────────────────────────────────────────
function FilterDropdown({ filters, onChange }: {
  filters: Record<string, boolean>
  onChange: (k: string, v: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative">
      <button onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1 h-8 w-8 justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-300 hover:border-orange-300 hover:text-orange-500 transition-all">
        <Filter className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 w-52 py-2">
          <p className="px-4 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wide">Chart Options</p>
          {FILTER_OPTIONS.map(opt => (
            <label key={opt.key} className="flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 select-none">
              <input
                type="checkbox"
                checked={!!filters[opt.key]}
                onChange={e => { onChange(opt.key, e.target.checked); setOpen(false) }}
                className="w-4 h-4 accent-orange-500 rounded"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">{opt.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Export dropdown ───────────────────────────────────────────────────────────
function ExportDropdown({ onExport, exporting }: { onExport: (f: string) => void; exporting: boolean }) {
  const [open, setOpen] = useState(false)
  const fmts = ['CSV', 'PDF', 'Excel', 'Image']
  return (
    <div className="relative">
      <button onClick={() => setOpen(v => !v)} disabled={exporting}
        className="flex items-center gap-1 h-8 w-8 justify-center bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-500 dark:text-gray-300 hover:border-orange-300 hover:text-orange-500 transition-all disabled:opacity-50">
        <Download className={`w-3.5 h-3.5 ${exporting ? 'animate-bounce' : ''}`} />
      </button>
      {open && !exporting && (
        <div className="absolute top-full right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 w-44 py-1">
          <p className="px-4 pb-1 text-xs font-semibold text-gray-400 uppercase tracking-wide pt-2">Export as</p>
          {fmts.map(f => (
            <button key={f} onClick={() => { onExport(f.toLowerCase()); setOpen(false) }}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-orange-50 dark:hover:bg-gray-700 hover:text-orange-700 dark:hover:text-orange-400 flex items-center gap-2">
              <FileDown className="w-3.5 h-3.5" />
              {f}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Build chart data from real AdminDashboardData ────────────────────────────
function buildChartDataFromDashboard(dashboard: AdminDashboardData | null | undefined) {
  if (!dashboard) return null

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const now = new Date()

  // Aggregate recent transactions by month for revenue/payments charts
  const revenueByMonth: Record<string, number> = {}
  const salesByMonth: Record<string, number> = {}
  const pendingByMonth: Record<string, number> = {}

  ;(dashboard.recentTransactions || []).forEach(t => {
    const d = new Date(t.createdAt)
    const key = months[d.getMonth()]
    revenueByMonth[key] = (revenueByMonth[key] || 0) + t.amountPaid
    if (t.paymentStatus === 'PAID') salesByMonth[key] = (salesByMonth[key] || 0) + 1
    if (t.paymentStatus === 'PENDING') pendingByMonth[key] = (pendingByMonth[key] || 0) + t.dueAmount
  })

  // Build last 12 months array
  const chartMonths = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    return months[d.getMonth()]
  })

  // Course-wise monthly sales from courseWiseSales (distribute evenly for chart shape)
  const totalSalesVal = dashboard.summary.totalSales
  const totalRevenueVal = dashboard.summary.totalRevenue
  const monthCount = chartMonths.length

  // Use team revenue distribution to approximate monthly trend
  const teamRevs = (dashboard.teamWiseRevenue || []).map(t => t.revenue)
  const avgTeamRev = teamRevs.length ? teamRevs.reduce((s, v) => s + v, 0) / teamRevs.length : 0

  return {
    revenue: {
      total: dashboard.summary.totalRevenue,
      monthly: Math.round(totalRevenueVal / Math.max(monthCount, 1)),
      growth: 0,
      chartData: chartMonths.map(month => ({
        month,
        revenue: revenueByMonth[month] || 0,
        sales: salesByMonth[month] || 0,
      })),
    },
    sales: {
      total: dashboard.summary.totalSales,
      monthly: Math.round(totalSalesVal / Math.max(monthCount, 1)),
      growth: 0,
      chartData: chartMonths.map(month => ({
        month,
        sales: salesByMonth[month] || 0,
        revenue: revenueByMonth[month] || 0,
      })),
    },
    students: {
      total: dashboard.summary.totalStudents,
      active: dashboard.summary.totalEnrollments,
      growth: 0,
      chartData: chartMonths.map(month => ({
        month,
        students: dashboard.summary.totalStudents,
        active: dashboard.summary.totalEnrollments,
      })),
    },
    payments: {
      collected: dashboard.summary.paidAmount,
      pending: dashboard.summary.pendingAmount,
      overdue: dashboard.summary.overdueAmount,
      chartData: chartMonths.map(month => ({
        month,
        collected: revenueByMonth[month] || 0,
        pending: pendingByMonth[month] || 0,
      })),
    },
  }
}

// ── Main ─────────────────────────────────────────────────────────────────────
export function AnalyticsSection({ dashboard, loading }: { dashboard?: AdminDashboardData | null; loading?: boolean }) {
  const [activeTab, setActiveTab]       = useState<TabKey>('revenue')
  const [timeRange,  setTimeRange]      = useState<TimeKey>('monthly')
  const [dateRange,  setDateRange]      = useState('last12months')
  const [exporting,  setExporting]      = useState(false)
  const [filters, setFilters]           = useState<Record<string, boolean>>({
    showTrends: true, showComparison: false, showProjection: false, smoothData: true,
  })
  const { toasts, addToast, removeToast } = useToast()

  const tab     = TABS.find(t => t.key === activeTab)!
  const drLabel = DATE_OPTIONS.find(d => d.key === dateRange)?.label ?? 'Last 12 months'

  // Use real data if available, otherwise fall back to mock (zeroed)
  const realData = buildChartDataFromDashboard(dashboard)
  const analyticsData = realData || mockAnalyticsData

  // ── Data helpers ──────────────────────────────────────────────────────────
  function getRawData(): ChartPoint[] {
    const raw = {
      revenue:  analyticsData.revenue.chartData.map(d => ({ x: d.month, y: d.revenue, y2: d.sales * 50000 })),
      sales:    analyticsData.sales.chartData.map(d => ({ x: d.month, y: d.sales })),
      students: analyticsData.students.chartData.map(d => ({ x: d.month, y: d.students, y2: d.active })),
      payments: analyticsData.payments.chartData.map(d => ({ x: d.month, y: d.collected, y2: d.pending })),
    }
    return raw[activeTab]
  }

  function getChartData(): ChartPoint[] {
    const raw = getRawData()
    const slices: Record<string, number> = {
      last7days: 2, last30days: 4, last3months: 3,
      last6months: 6, last12months: 12, thisyear: 12, lastyear: 12,
    }
    const n = slices[dateRange] ?? 12
    const d = raw.slice(-n)
    if (timeRange === 'weekly') return d.map((r, i) => ({ ...r, x: `W${i + 1}` }))
    if (timeRange === 'yearly') return [{ x: '2024', y: d.reduce((s, r) => s + r.y, 0), y2: d.reduce((s, r) => s + (r.y2 ?? 0), 0) }]
    return d
  }

  function getStats() {
    const m: Record<TabKey, { total: number; monthly: number; growth: number; label: string; label2: string }> = {
      revenue:  { total: analyticsData.revenue.total,      monthly: analyticsData.revenue.monthly,   growth: analyticsData.revenue.growth,   label: 'Total Revenue',   label2: 'Monthly Avg' },
      sales:    { total: analyticsData.sales.total,        monthly: analyticsData.sales.monthly,     growth: analyticsData.sales.growth,     label: 'Total Sales',     label2: 'Monthly Avg' },
      students: { total: analyticsData.students.total,     monthly: analyticsData.students.active,   growth: analyticsData.students.growth,  label: 'Total Students',  label2: 'Enrolled' },
      payments: { total: analyticsData.payments.collected, monthly: analyticsData.payments.pending,  growth: 0,                              label: 'Total Collected', label2: 'Pending' },
    }
    return m[activeTab]
  }

  function isCurrency() { return activeTab === 'revenue' || activeTab === 'payments' }

  // ── Export ────────────────────────────────────────────────────────────────
  async function handleExport(fmt: string) {
    setExporting(true)
    addToast({ title: 'Export Started', description: `Preparing ${fmt.toUpperCase()}…`, type: 'info', duration: 2000 })
    await new Promise(r => setTimeout(r, 1200))
    try {
      const data = getChartData()
      const stats = getStats()
      const date = new Date().toISOString().split('T')[0]
      const fn = `analytics-${activeTab}-${dateRange}-${date}.${fmt === 'excel' ? 'csv' : fmt}`

      let content = ''
      if (fmt === 'csv' || fmt === 'excel') {
        const headers = Object.keys(data[0]).join(',')
        const rows = data.map(r => Object.values(r).join(','))
        content = [headers, ...rows].join('\n')
      } else if (fmt === 'pdf' || fmt === 'image') {
        content = `ADYAPAN CRM — ${activeTab.toUpperCase()} ANALYTICS\nGenerated: ${new Date().toLocaleString()}\nDate Range: ${drLabel}\n\nTotal: ${isCurrency() ? formatCurrency(stats.total) : stats.total.toLocaleString()}\nGrowth: ${stats.growth > 0 ? '+' : ''}${stats.growth.toFixed(1)}%\n\n${data.map((r, i) => `${i + 1}. ${r.x}: ${r.y}`).join('\n')}`
      }

      const blob = new Blob([content], { type: 'text/plain' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      a.href = url; a.download = fn; a.click()
      URL.revokeObjectURL(url)
      addToast({ title: 'Export Complete', description: `${fn} downloaded.`, type: 'success' })
    } catch {
      addToast({ title: 'Export Failed', description: 'Please try again.', type: 'error' })
    }
    setExporting(false)
  }

  function handleFilterChange(key: string, checked: boolean) {
    setFilters(p => ({ ...p, [key]: checked }))
    const name = FILTER_OPTIONS.find(f => f.key === key)?.label ?? key
    addToast({ title: `${name} ${checked ? 'enabled' : 'disabled'}`, type: 'info', duration: 1500 })
  }

  function handleDateChange(key: string) {
    setDateRange(key)
    const label = DATE_OPTIONS.find(d => d.key === key)?.label ?? key
    addToast({ title: 'Date Range Updated', description: label, type: 'info', duration: 1500 })
  }

  function handleTimeChange(key: TimeKey) {
    setTimeRange(key)
    addToast({ title: 'View Updated', description: `Viewing by ${key}`, type: 'info', duration: 1200 })
  }

  const chartData = getChartData()
  const stats     = getStats()
  const activeFilters = FILTER_OPTIONS.filter(f => filters[f.key])

  return (
    <>
      <Card className="border border-gray-200 dark:border-gray-700 shadow-sm bg-white dark:bg-gray-800 overflow-hidden">
        {/* ── Header ── */}
        <div className="px-6 pt-5 pb-0">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Analytics Overview</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Track your business performance and growth metrics</p>
            </div>
            <div className="flex items-center gap-2">
              <DropDown label="Date Range" options={DATE_OPTIONS} value={dateRange} onChange={handleDateChange} />
              <FilterDropdown filters={filters} onChange={handleFilterChange} />
              <ExportDropdown onExport={handleExport} exporting={exporting} />
            </div>
          </div>

          {/* ── Tabs ── */}
          <div className="flex mt-5 border-b border-gray-100 dark:border-gray-700">
            {TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className={`relative flex-1 py-3 text-sm font-semibold transition-colors ${
                  activeTab === t.key ? 'text-gray-900 dark:text-white' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                }`}
              >
                {t.label}
                {activeTab === t.key && (
                  <motion.div
                    layoutId="tabUnderline"
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full"
                    style={{ backgroundColor: t.color }}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
              </button>
            ))}
          </div>

          {/* ── View by + active filters + growth ── */}
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-gray-500">View by:</span>
              <div className="flex gap-1">
                {TIME_RANGES.map(tr => (
                  <button
                    key={tr.key}
                    onClick={() => handleTimeChange(tr.key)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                      timeRange === tr.key
                        ? 'text-white'
                        : 'text-gray-500 hover:text-gray-700 bg-transparent'
                    }`}
                    style={timeRange === tr.key ? { backgroundColor: tab.color } : {}}
                  >
                    {tr.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeFilters.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-xs text-gray-400 font-medium">Filters:</span>
                  {activeFilters.map(f => (
                    <span key={f.key}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 cursor-pointer hover:bg-blue-100"
                      onClick={() => handleFilterChange(f.key, false)}>
                      {f.label}
                      <X className="w-2.5 h-2.5" />
                    </span>
                  ))}
                </div>
              )}
              <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full ${
                stats.growth > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
              }`}>
                {stats.growth > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {stats.growth > 0 ? '+' : ''}{stats.growth.toFixed(1)}% vs {timeRange}
              </span>
            </div>
          </div>
        </div>

        {/* ── Chart area ── */}
        <CardContent className="px-6 pb-0 pt-0">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Performance Trends</h3>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-2.5 py-1 rounded-lg font-medium">
                {isCurrency() ? 'Amount in ₹' : activeTab === 'sales' ? 'Number of Sales' : 'Student Count'}
              </span>
              <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-700 dark:text-gray-300 px-2.5 py-1 rounded-lg font-medium">
                {drLabel}
              </span>
              {exporting && (
                <span className="text-xs text-orange-500 flex items-center gap-1 font-medium">
                  <div className="w-3 h-3 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                  Exporting…
                </span>
              )}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${dateRange}-${timeRange}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="w-full border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-900 p-4"
            >
              <AreaChart
                data={chartData}
                color={tab.color}
                gradFrom={tab.gradFrom}
                gradTo={tab.gradTo}
                id={`${activeTab}-${timeRange}`}
                format={isCurrency() ? 'currency' : 'number'}
                timeRange={timeRange}
              />
            </motion.div>
          </AnimatePresence>
        </CardContent>

        {/* ── Summary stats ── */}
        <div className="grid grid-cols-3 gap-0 border-t border-gray-100 dark:border-gray-700 mt-4">
          {[
            { label: stats.label,  value: isCurrency() ? formatCurrency(stats.total)   : stats.total.toLocaleString('en-IN') },
            { label: stats.label2, value: isCurrency() ? formatCurrency(stats.monthly) : stats.monthly.toLocaleString('en-IN') },
            { label: 'Growth Rate', value: `${stats.growth > 0 ? '+' : ''}${stats.growth.toFixed(1)}%`, isGrowth: true },
          ].map((s, i) => (
            
            <div key={i} className={`text-center py-4 ${i < 2 ? 'border-r border-gray-100 dark:border-gray-700' : ''}`}>
              <div className={`text-xl font-bold tracking-tight ${
                'isGrowth' in s ? (stats.growth > 0 ? 'text-emerald-600' : 'text-red-500') : 'text-gray-900 dark:text-white'
              }`}
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}>
                {'isGrowth' in s
                  ? <span className="flex items-center justify-center gap-1">
                      {stats.growth > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                      {s.value}
                    </span>
                  : s.value}
              </div>
              <div className="text-xs text-gray-400 font-medium mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>
      </Card>

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </>
  )
}
