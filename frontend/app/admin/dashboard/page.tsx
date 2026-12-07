'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, Users, DollarSign, TrendingUp, Target, Clock, Briefcase, PhoneCall, PhoneIncoming, CalendarDays, Leaf, FileText, BarChart2, Megaphone, Settings, Zap, UserCheck, ArrowRight } from 'lucide-react'
import { useAdminLiveData } from '@/lib/use-admin-live-data'
import { formatCurrency } from '@/lib/utils'
import Link from 'next/link'

import { RecentTransaction } from '@/lib/admin-api'
import { SalesRecordsPanel } from '@/components/sales/sales-records-panel'

// ── Sales Calendar Component ──────────────────────────────────────────────────
function SalesCalendar({ transactions }: { transactions: RecentTransaction[] }) {
  const [currentMonth, setCurrentMonth] = React.useState(new Date())
  const [selectedDate, setSelectedDate] = React.useState<string | null>(null)
  const [enrollments, setEnrollments] = React.useState<any[]>([])
  const [loadingEnrollments, setLoadingEnrollments] = React.useState(true)

  // Fetch all enrollments (operations data) for calendar
  React.useEffect(() => {
    async function load() {
      try {
        const { authFetch } = await import('@/lib/auth')
        const res = await authFetch('/admin/enrollments')
        const data = await res.json()
        if (data.success && data.enrollments) {
          setEnrollments(data.enrollments)
        }
      } catch { /* ignore */ }
      finally { setLoadingEnrollments(false) }
    }
    load()
  }, [])

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthName = currentMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  // Group enrollments by enrollmentDate
  const salesByDate: Record<string, any[]> = {}
  enrollments.forEach(e => {
    const date = e.enrollmentDate ? e.enrollmentDate.slice(0, 10) : e.createdAt?.slice(0, 10)
    if (date) {
      if (!salesByDate[date]) salesByDate[date] = []
      salesByDate[date].push(e)
    }
  })

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1))
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1))

  const days: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) days.push(null)
  for (let d = 1; d <= daysInMonth; d++) days.push(d)

  const selectedSales = selectedDate ? (salesByDate[selectedDate] || []) : []

  return (
    <div>
      <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Sales Calendar</h2>
      {loadingEnrollments ? (
        <div className="flex items-center justify-center py-8"><RefreshCw className="w-5 h-5 animate-spin text-orange-500" /></div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMonth} className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 rounded-lg hover:bg-gray-50">◀ Prev</button>
            <div className="text-center">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">{monthName}</h3>
              {(() => {
                const monthEnrollments = enrollments.filter(e => {
                  const d = e.enrollmentDate ? e.enrollmentDate.slice(0, 7) : e.createdAt?.slice(0, 7)
                  return d === `${year}-${String(month + 1).padStart(2, '0')}`
                })
                const monthRevenue = monthEnrollments.reduce((s: number, e: any) => s + (e.paidAmount || 0), 0)
                return monthEnrollments.length > 0 ? (
                  <p className="text-xs text-emerald-600 font-semibold mt-0.5">Monthly Revenue: {formatCurrency(monthRevenue)} · {monthEnrollments.length} sale(s)</p>
                ) : null
              })()}
            </div>
            <button onClick={nextMonth} className="px-3 py-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 rounded-lg hover:bg-gray-50">Next ▶</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-[10px] font-semibold text-gray-400 uppercase py-1">{d}</div>
            ))}
            {days.map((day, i) => {
              if (day === null) return <div key={`empty-${i}`} />
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
              const hasSales = salesByDate[dateStr] && salesByDate[dateStr].length > 0
              const isSelected = selectedDate === dateStr
              const isToday = dateStr === new Date().toISOString().slice(0, 10)
              const salesCount = salesByDate[dateStr]?.length || 0

              return (
                <button
                  key={dateStr}
                  onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                  className={`relative p-2 rounded-xl text-sm transition-all ${
                    isSelected ? 'bg-orange-500 text-white shadow-md' :
                    hasSales ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold' :
                    isToday ? 'bg-blue-50 text-blue-700 font-semibold' :
                    'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {day}
                  {hasSales && !isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                      {Array.from({ length: Math.min(salesCount, 3) }).map((_, idx) => (
                        <span key={idx} className="w-1 h-1 rounded-full bg-emerald-500" />
                      ))}
                    </span>
                  )}
                  {isSelected && hasSales && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-orange-600 text-[9px] font-bold flex items-center justify-center shadow-sm">{salesCount}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Selected date details */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">
            {selectedDate ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Select a date'}
          </h3>
          {!selectedDate && (
            <p className="text-xs text-gray-400">Click on a date to see enrollments. Green dates have sales.</p>
          )}
          {selectedDate && selectedSales.length === 0 && (
            <p className="text-xs text-gray-400">No enrollments on this date.</p>
          )}
          {selectedSales.length > 0 && (
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {selectedSales.map((e: any) => (
                <div key={e.id} className="border border-gray-100 rounded-xl p-3">
                  <p className="text-sm font-semibold text-gray-900">{e.studentName}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{e.courseName}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-bold text-emerald-600">{formatCurrency(e.paidAmount || 0)}</span>
                    <span className="text-[10px] text-gray-400">{e.salespersonName} · {e.teamName}</span>
                  </div>
                </div>
              ))}
              <div className="border-t border-gray-100 pt-2 mt-2">
                <p className="text-xs font-semibold text-gray-500">Total: {formatCurrency(selectedSales.reduce((s: number, e: any) => s + (e.paidAmount || 0), 0))} · {selectedSales.length} enrollment(s)</p>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  )
}

function StatCard({ title, value, icon: Icon, color, href, onClick }: { title: string; value: string | number; icon: React.ElementType; color: string; href?: string; onClick?: () => void }) {
  // Extract color for icon from gradient class
  const iconColor = color.includes('blue') ? 'text-blue-500' 
    : color.includes('orange') ? 'text-orange-500'
    : color.includes('indigo') ? 'text-indigo-500'
    : color.includes('amber') ? 'text-amber-500'
    : color.includes('emerald') ? 'text-emerald-500'
    : color.includes('violet') ? 'text-violet-500'
    : color.includes('sky') ? 'text-sky-500'
    : color.includes('teal') ? 'text-teal-500'
    : color.includes('red') ? 'text-red-500'
    : color.includes('cyan') ? 'text-cyan-500'
    : 'text-gray-500'

  const iconBg = color.includes('blue') ? 'bg-blue-50' 
    : color.includes('orange') ? 'bg-orange-50'
    : color.includes('indigo') ? 'bg-indigo-50'
    : color.includes('amber') ? 'bg-amber-50'
    : color.includes('emerald') ? 'bg-emerald-50'
    : color.includes('violet') ? 'bg-violet-50'
    : color.includes('sky') ? 'bg-sky-50'
    : color.includes('teal') ? 'bg-teal-50'
    : color.includes('red') ? 'bg-red-50'
    : color.includes('cyan') ? 'bg-cyan-50'
    : 'bg-gray-50'

  const card = (
    <div className={`relative bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-5 hover:shadow-md transition-all overflow-hidden cursor-pointer`}>
      <div className={`absolute top-0 left-0 right-0 h-1 ${color}`} />
      <div className="flex items-center justify-between mb-3">
        <p className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">{title}</p>
        <div className={`w-10 h-10 rounded-xl ${iconBg} dark:bg-gray-800 flex items-center justify-center`}>
          <Icon className={`w-5 h-5 ${iconColor}`} strokeWidth={1.8} />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  )
  return href ? <Link href={href}>{card}</Link> : onClick ? <div onClick={onClick}>{card}</div> : card
}

export default function AdminDashboardPage() {
  const [teamMonth, setTeamMonth] = React.useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const { dashboard, loading, error, isLive, lastUpdated, reload } = useAdminLiveData(teamMonth || undefined)
  const s = dashboard?.summary

  const [overdueOpen, setOverdueOpen] = React.useState(false)
  const [overdueStudents, setOverdueStudents] = React.useState<any[]>([])
  const [overdueLoading, setOverdueLoading] = React.useState(false)

  const [middleDropStats, setMiddleDropStats] = React.useState({ count: 0, paid: 0, projected: 0, lost: 0 })
  const [refundStats, setRefundStats] = React.useState({ count: 0, paid: 0, refunded: 0 })

  React.useEffect(() => {
    async function fetchSpecialStats() {
      try {
        const { authFetch } = await import('@/lib/auth')
        const res = await authFetch('/admin/enrollments')
        const data = await res.json()
        if (data.success && data.enrollments) {
          // Filter by selected month if set (teamMonth is YYYY-MM)
          const inMonth = (e: any) => {
            if (!teamMonth) return true
            const d = e.enrollmentDate || e.createdAt
            return d && String(d).slice(0, 7) === teamMonth
          }
          const md = data.enrollments.filter((e: any) => e.middleDrop && inMonth(e))
          const rf = data.enrollments.filter((e: any) => e.refund && inMonth(e))
          const mdPaid = md.reduce((s: number, e: any) => s + Number(e.paidAmount || 0), 0)
          const mdProjected = md.reduce((s: number, e: any) => s + Number(e.totalCourseFee || 0) - Number(e.discount || 0), 0)
          // Lost amount = the pending amount operations set when marking middle drop,
          // fallback to (fee - discount - paid) if no pending stored
          const mdLost = md.reduce((s: number, e: any) => {
            const storedPending = Number(e.pendingAmount || 0)
            const calc = Math.max(0, Number(e.totalCourseFee || 0) - Number(e.discount || 0) - Number(e.paidAmount || 0))
            return s + (storedPending > 0 ? storedPending : calc)
          }, 0)
          setMiddleDropStats({
            count: md.length,
            paid: mdPaid,
            projected: mdProjected,
            lost: mdLost,
          })
          setRefundStats({
            count: rf.length,
            paid: rf.reduce((s: number, e: any) => s + Number(e.paidAmount || 0), 0),
            refunded: rf.reduce((s: number, e: any) => s + Number(e.refundAmount || 0), 0),
          })
        }
      } catch { /* ignore */ }
    }
    fetchSpecialStats()
  }, [teamMonth])

  async function fetchOverdueStudents() {
    setOverdueLoading(true)
    try {
      const { authFetch } = await import('@/lib/auth')
      const res = await authFetch('/admin/overdue-students')
      const data = await res.json()
      if (data.success) setOverdueStudents(data.overdueStudents || [])
    } catch (e) { console.error('Failed to fetch overdue:', e) }
    finally { setOverdueLoading(false) }
  }

  React.useEffect(() => { if (overdueOpen) fetchOverdueStudents() }, [overdueOpen])

  const stats = [
    { title: 'Employees',       value: loading ? '...' : (s?.totalEmployees ?? 0).toLocaleString(),   icon: Briefcase,     color: 'bg-gradient-to-r from-blue-400 to-blue-500',     href: '/admin/employees' },
    { title: 'Total Sales',     value: loading ? '…' : (s?.totalSales ?? 0).toLocaleString(),         icon: TrendingUp,    color: 'bg-gradient-to-r from-orange-400 to-orange-500',  href: '/sales' },
    { title: 'Team Leaders',    value: loading ? '...' : (s?.totalTeamLeaders ?? 0).toLocaleString(), icon: Target,        color: 'bg-gradient-to-r from-indigo-400 to-indigo-500',  href: '/team-leads' },
    { title: 'Total Revenue',   value: loading ? '…' : formatCurrency(s?.totalRevenue ?? 0),          icon: DollarSign,    color: 'bg-gradient-to-r from-amber-400 to-amber-500',    href: '/sales' },
    { title: 'Projected Revenue', value: loading ? '…' : formatCurrency((s?.totalRevenue ?? 0) + (s?.pendingAmount ?? 0)), icon: DollarSign, color: 'bg-gradient-to-r from-emerald-400 to-emerald-500', href: '/sales' },
    { title: 'Pending',         value: loading ? '…' : formatCurrency(s?.pendingAmount ?? 0),         icon: TrendingUp,    color: 'bg-gradient-to-r from-violet-400 to-violet-500',  href: '/sales' },
    { title: 'Total Students',  value: loading ? '…' : (s?.totalStudents ?? 0).toLocaleString(),      icon: Users,         color: 'bg-gradient-to-r from-sky-400 to-sky-500',        href: '/students' },
    { title: 'Overdue',         value: loading ? '…' : (s?.overdueCount ?? 0).toString(),              icon: Clock,         color: 'bg-gradient-to-r from-red-400 to-red-500',        onClick: () => setOverdueOpen(true) },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <div className="flex items-center gap-2 mt-1">
            {isLive ? (
              <>
                <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" /></span>
                <span className="text-xs text-emerald-600 font-medium">Live — Supabase connected</span>
              </>
            ) : <span className="text-xs text-gray-400">Connecting to Supabase…</span>}
            {lastUpdated && <span className="text-xs text-gray-400 hidden sm:block">· Updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>
        <button onClick={() => void reload()} disabled={loading} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh
        </button>
      </motion.div>

      {error && <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>}

      {/* Stats — 2 rows of 4 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <motion.div key={s.title} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <StatCard {...s} />
          </motion.div>
        ))}
      </div>

      {/* Incoming Leads & Lead Gen Pipeline */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-purple-600" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">Lead Gen &amp; Incoming Leads Pipeline</h2>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Live visibility into student leads submitted via Lead Gen links before &amp; after Manager / Sales TL assignment.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/lead-gen/dashboard" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 transition-colors">
              <Zap className="w-3.5 h-3.5" />
              Lead Gen Portal
            </Link>
            <Link href="/admin/leads-panel" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200 transition-colors">
              <Target className="w-3.5 h-3.5" />
              All Leads Panel
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 p-3">
            <p className="text-[10px] font-bold uppercase text-purple-600">Google Form Leads</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{loading ? '…' : (s?.googleFormsLeads ?? 0)}</p>
          </div>
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40 p-3">
            <p className="text-[10px] font-bold uppercase text-amber-600">Unassigned Pool</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{loading ? '…' : (s?.unassignedLeads ?? 0)}</p>
          </div>
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/40 p-3">
            <p className="text-[10px] font-bold uppercase text-blue-600">Total CRM Leads</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{loading ? '…' : (s?.totalLeads ?? 0)}</p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 p-3">
            <p className="text-[10px] font-bold uppercase text-emerald-600">Converted</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{loading ? '…' : (s?.convertedLeads ?? 0)}</p>
          </div>
        </div>

        {(dashboard?.recentIncomingLeads?.length ?? 0) > 0 && (
          <div className="overflow-x-auto border border-gray-100 dark:border-gray-800 rounded-xl">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800 text-[10px] font-bold uppercase text-gray-500">
                  <th className="py-2 px-3">Student</th>
                  <th className="py-2 px-3">Course / College</th>
                  <th className="py-2 px-3">Generated By</th>
                  <th className="py-2 px-3">Assignment</th>
                  <th className="py-2 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {dashboard!.recentIncomingLeads!.map(lead => (
                  <tr key={lead.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-gray-900 dark:text-white">{lead.name}</div>
                      <div className="text-[10px] text-gray-400 font-mono">{lead.mobile}</div>
                    </td>
                    <td className="py-2 px-3 text-gray-600 dark:text-gray-400">
                      <div>{lead.courseInterested?.name || 'General Inquiry'}</div>
                      {lead.collegeName && <div className="text-[10px] text-gray-400 truncate max-w-[160px]">{lead.collegeName}</div>}
                    </td>
                    <td className="py-2 px-3">
                      {lead.referralCode || lead.leadGen ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          <UserCheck className="w-3 h-3" />
                          {lead.leadGen?.name || lead.referralCode}
                        </span>
                      ) : (
                        <span className="text-[10px] text-gray-400">{lead.source === 'google_form' ? 'Direct Form' : lead.source}</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {lead.assignedTo ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {lead.assignedTo.name}{lead.team?.name ? ` (${lead.team.name})` : ''}
                        </span>
                      ) : lead.team ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          Team: {lead.team.name}
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                          Unassigned
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-[10px] text-gray-400">
                      {lead.createdAt ? new Date(lead.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Middle Drop & Refund Cards */}
      {(middleDropStats.count > 0 || refundStats.count > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {middleDropStats.count > 0 && (
            <Link href="/students">
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-gray-900 border-2 border-red-200 rounded-2xl p-4 hover:border-red-400 transition-all cursor-pointer">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                      <span className="text-red-500 font-bold text-sm">✗</span>
                    </div>
                    <p className="text-sm font-bold text-red-700">Middle Drop</p>
                  </div>
                  <span className="text-xs font-bold bg-red-100 text-red-600 px-2 py-0.5 rounded-full">{middleDropStats.count} students</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-red-50 rounded-lg p-2 text-center">
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">Collected</p>
                    <p className="text-xs font-bold text-emerald-600">{formatCurrency(middleDropStats.paid)}</p>
                  </div>
                  <div className="bg-red-50 rounded-lg p-2 text-center">
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">Projected</p>
                    <p className="text-xs font-bold text-gray-700">{formatCurrency(middleDropStats.projected)}</p>
                  </div>
                  <div className="bg-red-50 rounded-lg p-2 text-center">
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">Lost</p>
                    <p className="text-xs font-bold text-red-500">{formatCurrency(middleDropStats.lost)}</p>
                  </div>
                </div>
              </motion.div>
            </Link>
          )}
          {refundStats.count > 0 && (
            <Link href="/students">
              <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-gray-900 border-2 border-purple-200 rounded-2xl p-4 hover:border-purple-400 transition-all cursor-pointer">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                      <span className="text-purple-500 font-bold text-sm">↩</span>
                    </div>
                    <p className="text-sm font-bold text-purple-700">Refund</p>
                  </div>
                  <span className="text-xs font-bold bg-purple-100 text-purple-600 px-2 py-0.5 rounded-full">{refundStats.count} students</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-purple-50 rounded-lg p-2 text-center">
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">Refunded Amount</p>
                    <p className="text-xs font-bold text-purple-600">{formatCurrency(refundStats.refunded)}</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-2 text-center">
                    <p className="text-[10px] text-gray-500 font-semibold uppercase">Students</p>
                    <p className="text-xs font-bold text-gray-700">{refundStats.count}</p>
                  </div>
                </div>
              </motion.div>
            </Link>
          )}
        </div>
      )}

      {/* Team performance */}
      {!loading && (dashboard?.teamWiseRevenue?.length ?? 0) > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <h2 className="text-base font-bold text-gray-900 dark:text-white">Team Performance</h2>
            <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
              <span className="text-xs font-bold text-gray-500">Month:</span>
              <input
                type="month"
                value={teamMonth}
                onChange={e => setTeamMonth(e.target.value)}
                className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent"
              />
              {teamMonth && (
                <button onClick={() => setTeamMonth('')} className="text-xs font-bold text-orange-600 hover:text-orange-800 ml-1">× All Time</button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {dashboard!.teamWiseRevenue.map(team => (
              <div key={team.teamId} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4">
                <p className="text-sm font-bold text-gray-900 dark:text-white truncate">{team.teamName}</p>
                {team.teamLeader && <p className="text-xs text-orange-600 mt-0.5">TL: {team.teamLeader}</p>}
                <p className="text-xl font-bold text-gray-900 dark:text-white mt-2">{formatCurrency(team.revenue)}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                  <span>{team.totalEnrollments} enrollments</span>
                  <span>{team.totalSales} sales</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sales Calendar */}
      {!loading && <SalesCalendar transactions={dashboard?.recentTransactions ?? []} />}

      {/* Recent Sales Records */}
      {!loading && (
        <SalesRecordsPanel
          title="Recent Sales Records"
          subtitle="Edit or cancel pending sales before payment verification."
          month={teamMonth || undefined}
          limit={10}
          onMutated={reload}
          viewAllHref="/admin/sales"
        />
      )}

      {/* Quick nav */}
      <div>
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-3">Quick Access</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
          {[
            { label: 'Employees',     href: '/admin/employees',     icon: Users,          bg: 'bg-blue-50 dark:bg-blue-900/20',    color: 'text-blue-600' },
            { label: 'Attendance',    href: '/admin/attendance',    icon: CalendarDays,   bg: 'bg-indigo-50 dark:bg-indigo-900/20', color: 'text-indigo-600' },
            { label: 'Leaves',        href: '/admin/leaves',        icon: Leaf,           bg: 'bg-emerald-50 dark:bg-emerald-900/20', color: 'text-emerald-600' },
            { label: 'Sales',         href: '/sales',               icon: TrendingUp,     bg: 'bg-orange-50 dark:bg-orange-900/20', color: 'text-orange-600' },
            { label: 'Recruitment',   href: '/admin/recruitment',   icon: Briefcase,      bg: 'bg-violet-50 dark:bg-violet-900/20', color: 'text-violet-600' },
            { label: 'Documents',     href: '/admin/documents',     icon: FileText,       bg: 'bg-slate-50 dark:bg-slate-900/20',  color: 'text-slate-600' },
            { label: 'Performance',   href: '/admin/performance',   icon: BarChart2,      bg: 'bg-pink-50 dark:bg-pink-900/20',    color: 'text-pink-600' },
            { label: 'Announcements', href: '/admin/announcements', icon: Megaphone,      bg: 'bg-amber-50 dark:bg-amber-900/20',  color: 'text-amber-600' },
            { label: 'Leads',         href: '/admin/leads-panel',   icon: Target,         bg: 'bg-rose-50 dark:bg-rose-900/20',   color: 'text-rose-600' },
            { label: 'Lead Gen Team', href: '/lead-gen/dashboard',  icon: Zap,            bg: 'bg-purple-50 dark:bg-purple-900/20', color: 'text-purple-600' },
            { label: 'Settings',      href: '/settings',            icon: Settings,       bg: 'bg-gray-50 dark:bg-gray-800',      color: 'text-gray-600' },
          ].map(({ label, href, icon: Icon, bg, color }) => (
            <Link key={href} href={href}>
              <div className="group bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 text-center hover:border-orange-300 hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center mx-auto mb-2.5 group-hover:scale-110 transition-transform`}>
                  <Icon className={`w-5 h-5 ${color}`} strokeWidth={1.8} />
                </div>
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">{label}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Overdue Students Popup */}
      {overdueOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOverdueOpen(false)} />
          <div className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">Overdue Students</h3>
                <p className="text-xs text-gray-500 mt-0.5">Students with pending payments overdue by more than 10 days</p>
              </div>
              <button onClick={() => setOverdueOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none p-1">×</button>
            </div>
            <div className="overflow-y-auto flex-1">
              {overdueLoading && (
                <div className="flex items-center justify-center py-12">
                  <div className="w-6 h-6 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              {!overdueLoading && overdueStudents.length === 0 && (
                <div className="flex flex-col items-center py-12 text-gray-400">
                  <Clock className="w-10 h-10 mb-2 opacity-30" />
                  <p className="text-sm">No overdue students found</p>
                </div>
              )}
              {!overdueLoading && overdueStudents.map((student: any) => (
                <div key={student.id} className="px-6 py-4 border-b border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">{student.studentName}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{student.studentEmail} • {student.studentMobile}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{student.courseName} • POC: {student.salesperson}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-red-600">₹{student.pendingAmount.toLocaleString()}</p>
                      <p className="text-[10px] text-red-500 font-medium mt-0.5">{student.daysOverdue} days overdue</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">Enrolled: {student.enrollmentDate}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {!overdueLoading && overdueStudents.length > 0 && (
              <div className="px-6 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 flex-shrink-0">
                <p className="text-xs font-semibold text-gray-500">{overdueStudents.length} student{overdueStudents.length !== 1 ? 's' : ''} overdue • Total pending: ₹{overdueStudents.reduce((s: number, st: any) => s + st.pendingAmount, 0).toLocaleString()}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
