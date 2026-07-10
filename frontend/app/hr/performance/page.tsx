'use client'

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts'
import {
  Phone, PhoneCall, TrendingUp, Users, DollarSign, Clock, Target,
  Calendar, RefreshCw, ChevronDown, Award, Activity, UserCheck,
  BookOpen, CreditCard, BarChart2, ArrowUpRight, ArrowDownRight, Download,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { ADYAPAN_LOGO_BASE64 } from '@/lib/logo-base64'

// ── Types ─────────────────────────────────────────────────────────────────────
interface Employee {
  id: string
  name: string
  email: string
  role: string
  employeeId: string | null
  designation: string | null
  avatarUrl: string | null
  teamId: string | null
  teamName: string | null
}

interface AnalyticsData {
  success: boolean
  employee: any
  period: string
  summary: {
    totalCalls: number
    connectedCalls: number
    totalCallDuration: number
    avgCallDuration: number
    revenue: number
    pendingAmount: number
    totalStudents: number
    totalSales: number
    totalEnrollments: number
    conversionRate: number
    allTimeRevenue: number
    allTimePending: number
    allTimeSales: number
    allTimeEnrollments: number
  }
  leadsByStatus: Record<string, number>
  leadsBySource: Record<string, number>
  courseBreakdown: { course: string; count: number; revenue: number }[]
  dailyActivity: { date: string; calls: number; callMinutes: number; sales: number; revenue: number; leads: number }[]
  weeklyActivity: { week: string; calls: number; callMinutes: number; sales: number; revenue: number; leads: number }[]
  monthlyActivity: { month: string; calls: number; callMinutes: number; sales: number; revenue: number; leads: number }[]
  attendance: { presentDays: number; absentDays: number; totalDays: number; avgWorkHours: number; records: any[] }
  recentEnrollments: any[]
  recentPayments: any[]
}

const PERIODS = [
  { value: '1d', label: 'Today' },
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
  { value: '6m', label: '6 Months' },
  { value: '1y', label: '1 Year' },
]

const COLORS = ['#f97316', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899', '#eab308', '#06b6d4', '#ef4444']

const STATUS_COLORS: Record<string, string> = {
  NEW: '#3b82f6',
  CONNECTED: '#10b981',
  INTERESTED: '#f97316',
  DEMO_SCHEDULED: '#8b5cf6',
  CONVERTED: '#22c55e',
  LOST: '#ef4444',
}

// Format seconds to talk time string (e.g., "1h 31m 0s")
function formatTalkTime(seconds: number): string {
  if (!seconds || seconds === 0) return '0s'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function PerformancePage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([])
  const [selectedTeam, setSelectedTeam] = useState<string>('')
  const [selectedId, setSelectedId] = useState<string>('')
  const [period, setPeriod] = useState('30d')
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(false)
  const [listLoading, setListLoading] = useState(true)
  const [chartView, setChartView] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [downloading, setDownloading] = useState(false)
  const dashboardRef = useRef<HTMLDivElement>(null)

  // Download page as PDF with branded header — clean layout, no cut-off
  const handleDownload = useCallback(async () => {
    if (!dashboardRef.current || !data) return
    setDownloading(true)
    try {
      const html2canvas = (await import('html2canvas')).default
      const { default: jsPDF } = await import('jspdf')

      // Capture the dashboard content — ensure full height is captured
      const element = dashboardRef.current

      // Temporarily ensure full element is visible for capture
      const originalStyle = element.style.cssText
      element.style.overflow = 'visible'
      element.style.height = 'auto'
      element.style.maxHeight = 'none'
      element.style.fontFamily = 'Arial, Helvetica, sans-serif'

      // Force all children to use system font for clean PDF rendering
      const styleTag = document.createElement('style')
      styleTag.id = 'pdf-font-override'
      styleTag.textContent = '[data-pdf-capture] * { font-family: Arial, Helvetica, sans-serif !important; line-height: 1.4 !important; overflow: visible !important; }'
      document.head.appendChild(styleTag)
      element.setAttribute('data-pdf-capture', 'true')

      // Wait for font/layout to settle
      await new Promise(r => setTimeout(r, 300))

      const canvas = await html2canvas(element, {
        scale: 2.5,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        scrollX: 0,
        scrollY: -window.scrollY,
        windowHeight: element.scrollHeight + 100,
      })

      // Restore original styles
      element.style.cssText = originalStyle
      element.removeAttribute('data-pdf-capture')
      document.getElementById('pdf-font-override')?.remove()

      const imgData = canvas.toDataURL('image/png')
      const pdfWidth = 210 // A4 width mm
      const pdfMargin = 10
      const contentWidth = pdfWidth - (pdfMargin * 2)
      const headerBlockHeight = 35
      const contentImgHeight = (canvas.height * contentWidth) / canvas.width

      // Create PDF with enough height to fit everything in one page
      const totalPageHeight = headerBlockHeight + contentImgHeight + 15
      const pdf = new jsPDF('p', 'mm', [pdfWidth, Math.max(297, totalPageHeight)])

      // ── Header with logo ──
      const hY = 10

      // Add logo from base64
      const logoImg = new Image()
      logoImg.src = ADYAPAN_LOGO_BASE64
      await new Promise<void>((resolve) => {
        if (logoImg.complete) { resolve(); return }
        logoImg.onload = () => resolve()
        logoImg.onerror = () => resolve()
      })
      if (logoImg.complete && logoImg.naturalWidth > 0) {
        pdf.addImage(ADYAPAN_LOGO_BASE64, 'JPEG', pdfMargin, hY, 16, 16)
      }

      // Company name & subtitle
      pdf.setFontSize(20)
      pdf.setTextColor(44, 62, 80)
      pdf.setFont('helvetica', 'bold')
      pdf.text('ADYAPAN', pdfMargin + 20, hY + 7)
      pdf.setFontSize(9)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(130, 130, 130)
      pdf.text('CRM Call Analytics Report', pdfMargin + 20, hY + 13)

      // Right side info
      const rightX = pdfWidth - pdfMargin
      const teamName = data.employee.teamName || (selectedTeam ? teams.find(t => t.id === selectedTeam)?.name : '') || ''
      const periodLabel = PERIODS.find(p => p.value === period)?.label || period
      const now = new Date()
      const dateStr = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })

      pdf.setFontSize(12)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(44, 62, 80)
      pdf.text(teamName || data.employee.name || '', rightX, hY + 5, { align: 'right' })

      pdf.setFontSize(9)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(100, 100, 100)
      pdf.text(`Period: ${periodLabel}`, rightX, hY + 10, { align: 'right' })
      pdf.text(`Generated: ${dateStr}, ${timeStr}`, rightX, hY + 15, { align: 'right' })
      if (teamName && data.employee.name) {
        pdf.text(`Employee: ${data.employee.name}`, rightX, hY + 20, { align: 'right' })
      }

      // Divider line
      pdf.setDrawColor(200, 200, 200)
      pdf.setLineWidth(0.4)
      pdf.line(pdfMargin, hY + 25, pdfWidth - pdfMargin, hY + 25)

      // ── Dashboard content — proper aspect ratio, no stretching ──
      pdf.addImage(imgData, 'PNG', pdfMargin, hY + headerBlockHeight, contentWidth, contentImgHeight)

      pdf.save(`${data.employee.name || 'employee'}-performance-${period}.pdf`)
    } catch (err) {
      console.error('Download failed:', err)
    } finally {
      setDownloading(false)
    }
  }, [data, period, selectedTeam, teams])

  // Load employee list
  useEffect(() => {
    async function loadEmployees() {
      try {
        const res = await authFetch('/hr/employee-analytics/list')
        const json = await res.json()
        if (json.success) {
          setEmployees(json.employees)
          if (json.teams) setTeams(json.teams)
        }
      } catch { /* ignore */ }
      finally { setListLoading(false) }
    }
    loadEmployees()
  }, [])

  // Reset employee selection when team changes
  useEffect(() => {
    setSelectedId('')
    setData(null)
  }, [selectedTeam])

  // Filter employees by selected team
  const filteredEmployees = useMemo(() => {
    if (!selectedTeam) return employees
    return employees.filter(e => e.teamId === selectedTeam)
  }, [employees, selectedTeam])

  // Load analytics when employee or period changes
  useEffect(() => {
    if (!selectedId) return
    async function loadAnalytics() {
      setLoading(true)
      try {
        const res = await authFetch(`/hr/employee-analytics/${selectedId}?period=${period}`)
        const json = await res.json()
        if (json.success) setData(json)
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    loadAnalytics()
  }, [selectedId, period])

  const selectedEmployee = employees.find(e => e.id === selectedId)

  const chartData = useMemo(() => {
    if (!data) return []
    if (chartView === 'daily') return data.dailyActivity
    if (chartView === 'weekly') return data.weeklyActivity
    return data.monthlyActivity
  }, [data, chartView])

  const pieData = useMemo(() => {
    if (!data) return []
    return Object.entries(data.leadsByStatus).map(([name, value]) => ({ name, value }))
  }, [data])

  const sourceData = useMemo(() => {
    if (!data) return []
    return Object.entries(data.leadsBySource).map(([name, value]) => ({ name, value }))
  }, [data])

  return (
    <div className="p-4 sm:p-6 lg:p-8 min-h-screen bg-gradient-to-br from-slate-50 via-white to-orange-50/30 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BarChart2 className="w-7 h-7 text-orange-500" />
            Performance
          </h1>
          <p className="text-sm text-gray-500 mt-1">Employee performance insights with charts, KPIs, and filters</p>
        </div>
        {data && !loading && (
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-sm font-medium shadow-sm transition-all disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Downloading...' : 'Download Report'}
          </button>
        )}
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        {/* Team Dropdown */}
        <div className="relative flex-1 max-w-xs">
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            className="w-full appearance-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 pr-10 text-sm font-medium text-gray-800 dark:text-gray-200 shadow-sm hover:border-orange-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all cursor-pointer"
          >
            <option value="">All Teams</option>
            {teams.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>

        {/* Employee Dropdown */}
        <div className="relative flex-1 max-w-md">
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full appearance-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 pr-10 text-sm font-medium text-gray-800 dark:text-gray-200 shadow-sm hover:border-orange-300 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all cursor-pointer"
          >
            <option value="">Select Employee...</option>
            {filteredEmployees.map(emp => (
              <option key={emp.id} value={emp.id}>
                {emp.name} {emp.designation ? `(${emp.designation})` : ''} {emp.teamName ? `• ${emp.teamName}` : ''}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>

        {/* Period Selector */}
        <div className="flex bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-1 shadow-sm">
          {PERIODS.map(p => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                period === p.value
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {!selectedId && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-20 h-20 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mb-4">
            <Users className="w-10 h-10 text-orange-500" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-2">Select an Employee</h2>
          <p className="text-sm text-gray-500 max-w-sm">Choose an employee from the dropdown to view their detailed performance analytics, call data, revenue metrics, and more.</p>
        </motion.div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-24">
          <RefreshCw className="w-8 h-8 animate-spin text-orange-500" />
        </div>
      )}

      {/* Analytics Dashboard */}
      {data && !loading && (
        <motion.div ref={dashboardRef} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

          {/* Employee Profile Card */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-orange-400 to-pink-500 flex items-center justify-center text-white text-xl font-bold shadow-lg">
                {data.employee.name?.charAt(0) || '?'}
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-bold text-gray-900 dark:text-white">{data.employee.name}</h2>
                <div className="flex flex-wrap gap-2 mt-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">{data.employee.role}</span>
                  {data.employee.designation && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">{data.employee.designation}</span>}
                  {data.employee.teamName && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">{data.employee.teamName}</span>}
                  {data.employee.employeeId && <span className="text-xs text-gray-500">ID: {data.employee.employeeId}</span>}
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <p className="text-xs text-gray-500">All-time Revenue</p>
                <p className="text-lg font-bold text-emerald-600">{formatCurrency(data.summary.allTimeRevenue)}</p>
              </div>
            </div>
          </div>

          {/* KPI Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <KpiCard icon={Phone} label="Total Calls" value={data.summary.totalCalls} color="blue" />
            <KpiCard icon={PhoneCall} label="Connected" value={data.summary.connectedCalls} color="emerald" />
            <KpiCard icon={Clock} label="Talk Time" value={formatTalkTime(data.summary.totalCallDuration)} color="purple" />
            <KpiCard icon={DollarSign} label="Revenue" value={formatCurrency(data.summary.revenue)} color="green" />
            <KpiCard icon={CreditCard} label="Pending" value={formatCurrency(data.summary.pendingAmount)} color="amber" />
            <KpiCard icon={Target} label="Avg/Call" value={`${Math.round(data.summary.avgCallDuration)}s`} color="orange" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <KpiCard icon={Users} label="Students" value={data.summary.totalStudents} color="indigo" />
            <KpiCard icon={TrendingUp} label="Sales" value={data.summary.totalSales} color="emerald" />
            <KpiCard icon={BookOpen} label="Enrollments" value={data.summary.totalEnrollments} color="blue" />
            <KpiCard icon={Calendar} label="Attendance" value={`${data.attendance.presentDays}/${data.attendance.totalDays}`} color="teal" />
          </div>

          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Activity Chart — Calls & Talk Time */}
            <div className="lg:col-span-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-800 dark:text-white">Calls & Talk Time</h3>
                <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
                  {(['daily', 'weekly', 'monthly'] as const).map(v => (
                    <button key={v} onClick={() => setChartView(v)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-all capitalize ${
                        chartView === v ? 'bg-white dark:bg-gray-700 text-orange-600 shadow-sm' : 'text-gray-500'
                      }`}>{v}</button>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey={chartView === 'monthly' ? 'month' : chartView === 'weekly' ? 'week' : 'date'} tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} label={{ value: 'Calls', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} label={{ value: 'Minutes', angle: 90, position: 'insideRight', style: { fontSize: 10 } }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="calls" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Calls" />
                  <Bar yAxisId="right" dataKey="callMinutes" fill="#f97316" radius={[4, 4, 0, 0]} name="Talk Time (min)" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Lead Status Pie Chart */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4">Lead Status Breakdown</h3>
              {pieData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                        {pieData.map((entry, idx) => (
                          <Cell key={idx} fill={STATUS_COLORS[entry.name] || COLORS[idx % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="grid grid-cols-2 gap-1 mt-2">
                    {pieData.map((entry, idx) => (
                      <div key={entry.name} className="flex items-center gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[entry.name] || COLORS[idx % COLORS.length] }} />
                        <span className="text-[10px] text-gray-600 dark:text-gray-400 truncate">{entry.name}</span>
                        <span className="text-[10px] font-bold text-gray-800 dark:text-gray-200 ml-auto">{entry.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center h-48 text-gray-400 text-sm">No lead data</div>
              )}
            </div>
          </div>

          {/* Second Row: Course Revenue + Lead Source + Attendance */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Course Revenue Bar Chart */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4">Course-wise Revenue</h3>
              {data.courseBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data.courseBreakdown} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="course" type="category" width={100} tick={{ fontSize: 9 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="revenue" fill="#f97316" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48 text-gray-400 text-sm">No course sales</div>
              )}
            </div>

            {/* Lead Source */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4">Lead Sources</h3>
              {sourceData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={sourceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="value" fill="#8b5cf6" radius={[6, 6, 0, 0]} name="Leads" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-48 text-gray-400 text-sm">No source data</div>
              )}
            </div>

            {/* Attendance Summary */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4">Attendance Overview</h3>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="relative w-28 h-28 mx-auto">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" fill="none" stroke="#e5e7eb" strokeWidth="10" />
                      <circle cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="10"
                        strokeDasharray={`${(data.attendance.presentDays / Math.max(data.attendance.totalDays, 1)) * 251.2} 251.2`}
                        strokeLinecap="round" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-xl font-bold text-gray-800 dark:text-white">
                        {data.attendance.totalDays > 0 ? Math.round((data.attendance.presentDays / data.attendance.totalDays) * 100) : 0}%
                      </span>
                      <span className="text-[10px] text-gray-500">Present</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-2">
                    <p className="text-lg font-bold text-emerald-600">{data.attendance.presentDays}</p>
                    <p className="text-[10px] text-gray-500">Present</p>
                  </div>
                  <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-2">
                    <p className="text-lg font-bold text-red-500">{data.attendance.absentDays}</p>
                    <p className="text-[10px] text-gray-500">Absent</p>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-2">
                    <p className="text-lg font-bold text-blue-600">{data.attendance.avgWorkHours}h</p>
                    <p className="text-[10px] text-gray-500">Avg/Day</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Call Duration Chart */}
          {/* Recent Enrollments & Payments Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Recent Enrollments */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-orange-500" /> Recent Enrollments
              </h3>
              {data.recentEnrollments.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {data.recentEnrollments.map((e: any) => (
                    <div key={e.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                      <div>
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{e.studentName}</p>
                        <p className="text-xs text-gray-500">{e.courseName}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-emerald-600">{formatCurrency(e.paidAmount)}</p>
                        {e.pendingAmount > 0 && <p className="text-[10px] text-amber-600">Pending: {formatCurrency(e.pendingAmount)}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-sm text-gray-400 py-8">No enrollments in this period</p>
              )}
            </div>

            {/* Recent Payments */}
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-gray-800 dark:text-white mb-4 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-500" /> Recent Payments
              </h3>
              {data.recentPayments.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {data.recentPayments.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
                      <div>
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{formatCurrency(p.amountPaid)}</p>
                        <p className="text-xs text-gray-500">{p.paymentMode}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          p.paymentStatus === 'SUCCESS' ? 'bg-emerald-100 text-emerald-700' :
                          p.paymentStatus === 'PENDING' ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-600'
                        }`}>{p.paymentStatus}</span>
                        {p.paidAt && <p className="text-[10px] text-gray-400 mt-1">{new Date(p.paidAt).toLocaleDateString('en-IN')}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-sm text-gray-400 py-8">No payments in this period</p>
              )}
            </div>
          </div>

          {/* All-time Summary Footer */}
          <div className="bg-gradient-to-r from-orange-500 to-pink-500 rounded-2xl p-6 text-white shadow-lg">
            <h3 className="text-sm font-medium opacity-90 mb-3">All-Time Performance Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-2xl font-bold">{formatCurrency(data.summary.allTimeRevenue)}</p>
                <p className="text-xs opacity-80">Total Revenue</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{formatCurrency(data.summary.allTimePending)}</p>
                <p className="text-xs opacity-80">Pending Amount</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{data.summary.allTimeSales}</p>
                <p className="text-xs opacity-80">Total Sales</p>
              </div>
              <div>
                <p className="text-2xl font-bold">{data.summary.allTimeEnrollments}</p>
                <p className="text-xs opacity-80">Total Enrollments</p>
              </div>
            </div>
          </div>

        </motion.div>
      )}
    </div>
  )
}

// ── KPI Card Component ─────────────────────────────────────────────────────
function KpiCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) {
  const colorMap: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-900/20',
    green: 'bg-green-50 text-green-600 dark:bg-green-900/20',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-900/20',
    orange: 'bg-orange-50 text-orange-600 dark:bg-orange-900/20',
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-900/20',
    teal: 'bg-teal-50 text-teal-600 dark:bg-teal-900/20',
    red: 'bg-red-50 text-red-600 dark:bg-red-900/20',
  }
  return (
    <motion.div whileHover={{ scale: 1.02 }} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-8 h-8 rounded-lg ${colorMap[color] || colorMap.blue} flex items-center justify-center mb-2`}>
        <Icon className="w-4 h-4" />
      </div>
      <p className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">{value}</p>
      <p className="text-[10px] sm:text-xs text-gray-500 font-medium mt-0.5">{label}</p>
    </motion.div>
  )
}
