'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertTriangle, CheckCircle2, Clock, Search, XCircle } from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { Button } from '@/components/ui/button'

type Enrollment = {
  id: string
  studentName: string
  studentEmail: string
  studentMobile: string
  courseName: string
  courseCategory: string
  totalCourseFee: number
  paidAmount: number
  pendingAmount: number
  paymentStatus: string
  paymentMode: string
  enrollmentDate: string
  courseStartDate: string
  daysOld: number
  batch: string
  isOnline: boolean
  salespersonName: string
}

const STATUS_COLORS: Record<string, string> = {
  PAID: 'bg-emerald-100 text-emerald-700',
  PARTIAL: 'bg-amber-100 text-amber-700',
  PENDING: 'bg-orange-100 text-orange-700',
  OVERDUE: 'bg-red-100 text-red-700',
  ON_HOLD: 'bg-gray-200 text-gray-600',
  FAILED: 'bg-red-200 text-red-800',
}

function getBadgeColor(daysOld: number, status: string) {
  if (status === 'PAID') return null
  if (daysOld > 10) return 'bg-red-100 text-red-700'
  if (daysOld >= 7) return 'bg-orange-100 text-orange-700'
  if (daysOld >= 5) return 'bg-amber-100 text-amber-700'
  return null
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
}

function getBatch(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export default function EnrollmentsPage() {
  const searchParams = useSearchParams()
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [batchFilter, setBatchFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [modeFilter, setModeFilter] = useState(searchParams.get('mode') || 'ALL')

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        const res = await authFetch('/operations/enrollments')
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.message || 'Failed to load')
        setEnrollments(data.enrollments || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const batches = useMemo(() => {
    const set = new Set(enrollments.map(e => getBatch(e.courseStartDate)))
    return ['ALL', ...Array.from(set).sort((a, b) => new Date(b).getTime() - new Date(a).getTime())]
  }, [enrollments])

  const filtered = useMemo(() => {
    return enrollments.filter(e => {
      if (search && !`${e.studentName} ${e.studentEmail} ${e.courseName} ${e.studentMobile}`.toLowerCase().includes(search.toLowerCase())) return false
      if (batchFilter !== 'ALL' && getBatch(e.courseStartDate) !== batchFilter) return false
      if (statusFilter !== 'ALL' && e.paymentStatus !== statusFilter) return false
      if (modeFilter === 'online' && !e.isOnline) return false
      if (modeFilter === 'offline' && e.isOnline) return false
      return true
    })
  }, [enrollments, search, batchFilter, statusFilter, modeFilter])

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Enrollments</h1>
          <p className="text-sm text-gray-500">{filtered.length} of {enrollments.length} shown</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search name, email, mobile, course..."
            className="w-full pl-9 pr-3 h-10 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>
        <select value={batchFilter} onChange={e => setBatchFilter(e.target.value)}
          className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          {batches.map(b => <option key={b} value={b}>{b === 'ALL' ? 'All Batches' : b}</option>)}
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PENDING">Pending</option>
          <option value="OVERDUE">Overdue</option>
          <option value="ON_HOLD">On Hold</option>
        </select>
        <select value={modeFilter} onChange={e => setModeFilter(e.target.value)}
          className="h-10 rounded-xl border border-gray-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400">
          <option value="ALL">All Sales</option>
          <option value="online">Online Sales</option>
          <option value="offline">Offline Sales</option>
        </select>
      </div>

      {loading && (
        <div className="flex justify-center py-20">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
        </div>
      )}

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-4 text-sm">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-center py-16 text-gray-400 text-sm">No enrollments match your filters.</div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  {['Student', 'Course', 'Batch', 'Mode', 'Fee', 'Paid', 'Pending', 'Status', 'Days', 'Sold By'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(e => {
                  const reminderBadge = getBadgeColor(e.daysOld, e.paymentStatus)
                  return (
                    <tr key={e.id} className="border-t border-gray-50 hover:bg-gray-50/50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{e.studentName}</p>
                        <p className="text-xs text-gray-400">{e.studentEmail}</p>
                        <p className="text-xs text-gray-400 font-mono">{e.studentMobile}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{e.courseName}</p>
                        <p className="text-xs text-gray-400">{e.courseCategory}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">{getBatch(e.courseStartDate)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${e.isOnline ? 'bg-blue-100 text-blue-700' : 'bg-violet-100 text-violet-700'}`}>
                          {e.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">{fmt(e.totalCourseFee)}</td>
                      <td className="px-4 py-3 text-emerald-600 font-semibold whitespace-nowrap">{fmt(e.paidAmount)}</td>
                      <td className="px-4 py-3 text-red-600 font-semibold whitespace-nowrap">{fmt(e.pendingAmount)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${STATUS_COLORS[e.paymentStatus] || 'bg-gray-100 text-gray-600'}`}>
                          {e.paymentStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {reminderBadge ? (
                          <span className={`text-xs font-bold px-2 py-1 rounded-full ${reminderBadge}`}>
                            Day {e.daysOld}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">Day {e.daysOld}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">{e.salespersonName}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
