'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Search, RefreshCw, Users, GraduationCap, DollarSign, Clock, Pencil } from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency, cn } from '@/lib/utils'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { Badge } from '@/components/ui/badge'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import { getSaleWorkflowLabel, getSaleWorkflowStatus, type SaleDeletionRecord } from '@/lib/sales-api'

type StudentEnrollment = {
  id: string
  enrollmentId?: string
  courseId?: string
  studentCode?: string | null
  studentName: string
  studentEmail: string
  studentMobile: string
  courseName: string
  courseCategory: string
  program?: string
  duration?: number
  courseStartDate?: string
  courseMode?: string
  dueDate?: string | null
  totalCourseFee: number
  paidAmount: number
  discount: number
  paymentStatus: string
  saleStatus?: string
  paymentMode?: string
  salespersonId?: string
  salespersonName: string
  teamName: string
  teamLeaderName: string
  enrollmentDate: string
  createdAt: string
}

export default function ManagerStudentsPage() {
  const [students, setStudents] = useState<StudentEnrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const PAGE_SIZE = 25

  async function loadStudents() {
    setLoading(true)
    setError('')
    try {
      const res = await authFetch('/manager/students')
      const json = await res.json()
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to load students')
      setStudents(json.students || [])
    } catch (err: any) {
      setError(err.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadStudents() }, [])
  useEffect(() => { setPage(1) }, [search, statusFilter])

  const filtered = useMemo(() => {
    return students.filter(s => {
      const needle = search.toLowerCase()
      const matchSearch = !needle || [s.studentName, s.studentEmail, s.studentMobile, s.courseName, s.salespersonName, s.teamName].some(v => v.toLowerCase().includes(needle))
      const wf = getSaleWorkflowStatus(s)
      const matchStatus = statusFilter === 'all' || wf === statusFilter
      return matchSearch && matchStatus
    })
  }, [students, search, statusFilter])

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const totalRevenue = students.reduce((sum, s) => sum + s.paidAmount, 0)
  const totalPending = students.reduce((sum, s) => sum + Math.max(0, s.totalCourseFee - s.discount - s.paidAmount), 0)

  if (loading) return <div className="flex items-center justify-center py-20"><AdyapanLoader message="Loading students" /></div>

  if (error) return (
    <div className="p-6">
      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        {error}<button onClick={loadStudents} className="ml-3 text-orange-500 underline text-xs">Retry</button>
      </div>
    </div>
  )

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Students</h1>
          <p className="text-sm text-gray-500 mt-1">All students from your managed teams</p>
        </div>
        <button onClick={loadStudents} className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:border-orange-300 hover:text-orange-600 transition-all">
          <RefreshCw className="h-4 w-4" />Refresh
        </button>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center"><GraduationCap className="w-5 h-5 text-blue-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Total</p><p className="text-xl font-bold text-gray-900">{students.length}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center"><DollarSign className="w-5 h-5 text-emerald-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Revenue</p><p className="text-lg font-bold text-emerald-700">{formatCurrency(totalRevenue)}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center"><Clock className="w-5 h-5 text-amber-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Pending</p><p className="text-lg font-bold text-amber-700">{formatCurrency(totalPending)}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center"><Users className="w-5 h-5 text-green-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Paid</p><p className="text-xl font-bold text-green-700">{students.filter(s => s.paymentStatus === 'PAID').length}</p></div>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student, course, team..." className="w-full pl-9 pr-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ['all', 'All'],
            ['PENDING', 'Pending'],
            ['PARTIAL', 'Partially Completed'],
            ['COMPLETED', 'Completed'],
            ['VERIFIED', 'Verified'],
          ].map(([key, label]) => (
            <button key={key} onClick={() => setStatusFilter(key)} className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${statusFilter === key ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>{label}</button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-gray-50">
              <tr>
                {['Student', 'Contact', 'Course', 'Team Leader', 'Reg. Date', 'Status', 'Amount', 'Paid', 'Pending', 'Action'].map(h => (
                  <th key={h} className={`py-3 px-4 text-[10px] font-semibold text-gray-500 uppercase whitespace-nowrap ${h === 'Action' ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {paginated.map(s => {
                const pending = Math.max(0, s.totalCourseFee - s.discount - s.paidAmount)
                const wfStatus = getSaleWorkflowStatus(s)
                return (
                  <tr key={s.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4 text-sm font-medium text-gray-900">{s.studentName}</td>
                    <td className="py-3 px-4">
                      <p className="text-xs text-gray-600">{s.studentEmail}</p>
                      <p className="text-xs text-gray-400">{s.studentMobile}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-gray-700">{s.courseName}</p>
                      <p className="text-[10px] text-gray-400">{s.courseCategory}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-xs font-medium text-gray-700">{s.teamLeaderName}</p>
                      <p className="text-[10px] text-gray-400">via {s.salespersonName}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                      {s.enrollmentDate ? new Date(s.enrollmentDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <Badge className={cn('text-[10px] border-0',
                        wfStatus === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' :
                        wfStatus === 'COMPLETED' ? 'bg-blue-50 text-blue-700' :
                        wfStatus === 'PARTIAL' ? 'bg-indigo-50 text-indigo-700' :
                        'bg-amber-50 text-amber-700'
                      )}>{getSaleWorkflowLabel(wfStatus)}</Badge>
                    </td>
                    <td className="py-3 px-4 text-sm font-semibold text-gray-900">{formatCurrency(s.totalCourseFee - s.discount)}</td>
                    <td className="py-3 px-4 text-sm font-semibold text-emerald-600">{formatCurrency(s.paidAmount)}</td>
                    <td className="py-3 px-4 text-sm font-semibold text-red-500">{formatCurrency(pending)}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setEditingSale({
                          id: s.enrollmentId || s.id,
                          enrollmentId: s.enrollmentId || s.id,
                          courseId: s.courseId || '',
                          studentCode: s.studentCode,
                          studentName: s.studentName,
                          studentMobile: s.studentMobile,
                          studentEmail: s.studentEmail,
                          courseName: s.courseName,
                          program: s.program || s.courseCategory,
                          duration: s.duration,
                          courseStartDate: s.courseStartDate,
                          courseMode: s.courseMode || 'offline',
                          salespersonId: s.salespersonId,
                          salespersonName: s.salespersonName,
                          totalCourseFee: s.totalCourseFee,
                          discount: s.discount,
                          paymentMode: s.paymentMode || 'offline',
                          dueDate: s.dueDate,
                          amount: Math.max(0, s.totalCourseFee - s.discount),
                          paidAmount: s.paidAmount,
                          saleStatus: s.saleStatus,
                          paymentStatus: s.paymentStatus,
                          enrollmentDate: s.enrollmentDate,
                          createdAt: s.createdAt,
                        })}
                        title="Edit student & payment status"
                        aria-label={`Edit ${s.studentName}`}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <GraduationCap className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No students found</p>
          </div>
        )}
        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(filtered.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(filtered.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      <AddSaleModal
        open={Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => setEditingSale(null)}
        onSuccess={() => { void loadStudents() }}
      />
    </div>
  )
}
