'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Filter, Calendar, CheckCircle2, Clock, ChevronLeft, ChevronRight,
  Eye, X, Download, RefreshCw, User, Mail, Phone, GraduationCap, Building2, Settings2,
} from 'lucide-react'
import Link from 'next/link'
import { authFetch } from '@/lib/auth'

type Submission = {
  id: string
  name: string
  email: string
  contactNumber: string
  whatsappNumber: string
  collegeName: string
  fieldOfStudy: string
  yearOfStudy: string
  sessionType: string
  preferredDomainLive: string | null
  preferredDomainRecorded: string | null
  jobAssistanceDomain: string | null
  preferredMonth: string
  modeOfTraining: string
  amountPaid: string
  pendingAmount: string | null
  totalFee: string
  paymentScreenshotUrl: string | null
  executiveName: string
  referFriends: string
  registrationDate?: string | null
  pendingPaymentDate: string
  status: 'PENDING' | 'ONBOARDED'
  createdAt: string
}

type Pagination = {
  page: number
  limit: number
  total: number
  totalPages: number
}

export default function GetStartedDataPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'PENDING' | 'ONBOARDED'>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const fetchSubmissions = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('page', String(page))
      params.set('limit', '20')
      if (appliedSearch.trim()) params.set('search', appliedSearch.trim())
      if (statusFilter) params.set('status', statusFilter)
      if (fromDate) params.set('from', fromDate)
      if (toDate) params.set('to', toDate)

      const res = await authFetch(`/operations/get-started-submissions?${params}`)
      const json = await res.json()
      if (json.success) {
        setSubmissions(json.submissions)
        setPagination(json.pagination)
      }
    } catch (err) {
      console.error('Failed to fetch submissions:', err)
    } finally {
      setLoading(false)
    }
  }, [appliedSearch, statusFilter, fromDate, toDate])

  useEffect(() => {
    fetchSubmissions(1)
  }, [fetchSubmissions])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (search.trim() === appliedSearch) {
      void fetchSubmissions(1)
    } else {
      setAppliedSearch(search.trim())
    }
  }

  async function toggleStatus(id: string, currentStatus: string) {
    const newStatus = currentStatus === 'PENDING' ? 'ONBOARDED' : 'PENDING'
    setUpdatingId(id)
    try {
      const res = await authFetch(`/operations/get-started-submissions/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      })
      const json = await res.json()
      if (json.success) {
        setSubmissions(prev => prev.map(s => s.id === id ? { ...s, status: newStatus as any } : s))
        if (selectedSubmission?.id === id) {
          setSelectedSubmission(prev => prev ? { ...prev, status: newStatus as any } : null)
        }
      }
    } catch (err) {
      console.error('Failed to update status:', err)
    } finally {
      setUpdatingId(null)
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  }

  return (
    <div className="p-4 md:p-6 max-w-[1400px] mx-auto">
      {/* Page Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Get Started Submissions</h1>
          <p className="text-gray-500 text-sm mt-1">Student registration data from the public Get Started form</p>
        </div>
        <Link
          href="/operations/get-started/domains"
          className="h-9 px-4 flex items-center gap-1.5 bg-gray-100 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-200 transition-all"
        >
          <Settings2 className="w-4 h-4" /> Manage Domains
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <form onSubmit={handleSearchSubmit} className="flex flex-1 min-w-[240px] gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, email, phone, executive..."
                value={search}
                onChange={e => {
                  const val = e.target.value
                  setSearch(val)
                  if (!val.trim() && appliedSearch) setAppliedSearch('')
                }}
                className="w-full h-10 pl-9 pr-4 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400 transition-all"
              />
            </div>
            <button
              type="submit"
              className="h-10 px-4 bg-orange-500 text-white text-sm font-medium rounded-xl hover:bg-orange-600 transition-colors flex items-center gap-1.5 flex-shrink-0"
            >
              <Search className="w-4 h-4" /> Search
            </button>
          </form>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as any)}
            className="h-10 px-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
          >
            <option value="">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="ONBOARDED">Onboarded</option>
          </select>

          {/* Date Filters */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={fromDate}
              onChange={e => setFromDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
              title="From date"
            />
            <span className="text-gray-400 text-xs">to</span>
            <input
              type="date"
              value={toDate}
              onChange={e => setToDate(e.target.value)}
              className="h-10 px-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200"
              title="To date"
            />
          </div>

          {/* Refresh */}
          <button
            onClick={() => fetchSubmissions(pagination.page)}
            className="h-10 w-10 flex items-center justify-center rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4 text-gray-600" />
          </button>
        </div>

        {/* Stats Row */}
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <span>Total: <strong className="text-gray-700">{pagination.total}</strong></span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Most recent first</span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" />
          </div>
        ) : submissions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <GraduationCap className="w-12 h-12 mb-3" />
            <p className="text-sm">No submissions found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Contact</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Course</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Payment</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Executive</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-600">Status</th>
                  <th className="text-center px-4 py-3 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {submissions.map(sub => (
                  <tr key={sub.id} className="hover:bg-orange-50/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{sub.name}</div>
                      <div className="text-xs text-gray-500">{sub.collegeName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-700">{sub.email}</div>
                      <div className="text-xs text-gray-500">{sub.contactNumber}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-700">{sub.preferredDomainLive || sub.preferredDomainRecorded || '-'}</div>
                      <div className="text-xs text-gray-500">{sub.sessionType} / {sub.modeOfTraining}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">Paid: {sub.amountPaid}</div>
                      <div className="text-xs text-gray-500">Total: {sub.totalFee}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{sub.executiveName}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{formatDate(sub.createdAt)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                        sub.status === 'ONBOARDED'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {sub.status === 'ONBOARDED' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {sub.status === 'ONBOARDED' ? 'Onboarded' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedSubmission(sub)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                          title="View details"
                        >
                          <Eye className="w-4 h-4 text-gray-600" />
                        </button>
                        <button
                          onClick={() => toggleStatus(sub.id, sub.status)}
                          disabled={updatingId === sub.id}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                            sub.status === 'PENDING'
                              ? 'bg-green-500 text-white hover:bg-green-600'
                              : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                          } disabled:opacity-50`}
                          title={sub.status === 'PENDING' ? 'Mark as Onboarded' : 'Mark as Pending'}
                        >
                          {updatingId === sub.id ? '...' : sub.status === 'PENDING' ? 'Onboard' : 'Undo'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50/50">
            <span className="text-xs text-gray-500">
              Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => fetchSubmissions(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4 text-gray-600" />
              </button>
              {(() => {
                const pages: (number | string)[] = []
                const total = pagination.totalPages
                const current = pagination.page

                if (total <= 7) {
                  for (let i = 1; i <= total; i++) pages.push(i)
                } else {
                  pages.push(1)
                  if (current > 3) pages.push('...')
                  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
                    pages.push(i)
                  }
                  if (current < total - 2) pages.push('...')
                  pages.push(total)
                }

                return pages.map((page, idx) =>
                  typeof page === 'string' ? (
                    <span key={`ellipsis-${idx}`} className="w-7 h-7 flex items-center justify-center text-xs text-gray-400">
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => fetchSubmissions(page)}
                      className={`w-7 h-7 rounded-lg text-xs font-medium transition-colors ${
                        current === page
                          ? 'bg-orange-500 text-white'
                          : 'text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {page}
                    </button>
                  )
                )
              })()}
              <button
                onClick={() => fetchSubmissions(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4 text-gray-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedSubmission && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setSelectedSubmission(null)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
                <h3 className="font-bold text-gray-900">Submission Details</h3>
                <button onClick={() => setSelectedSubmission(null)} className="p-1 hover:bg-gray-100 rounded-lg">
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>
              <div className="p-6 space-y-4">
                <DetailSection title="Personal Information">
                  <DetailRow icon={<User className="w-4 h-4" />} label="Name" value={selectedSubmission.name} />
                  <DetailRow icon={<Mail className="w-4 h-4" />} label="Email" value={selectedSubmission.email} />
                  <DetailRow icon={<Phone className="w-4 h-4" />} label="Contact" value={selectedSubmission.contactNumber} />
                  <DetailRow icon={<Phone className="w-4 h-4" />} label="WhatsApp" value={selectedSubmission.whatsappNumber} />
                </DetailSection>

                <DetailSection title="Academic Details">
                  <DetailRow icon={<Building2 className="w-4 h-4" />} label="College" value={selectedSubmission.collegeName} />
                  <DetailRow icon={<GraduationCap className="w-4 h-4" />} label="Field" value={selectedSubmission.fieldOfStudy} />
                  <DetailRow label="Year" value={selectedSubmission.yearOfStudy} />
                </DetailSection>

                <DetailSection title="Course Preferences">
                  <DetailRow label="Session Type" value={selectedSubmission.sessionType} />
                  {selectedSubmission.preferredDomainLive && <DetailRow label="Domain (Live)" value={selectedSubmission.preferredDomainLive} />}
                  {selectedSubmission.preferredDomainRecorded && <DetailRow label="Domain (Recorded)" value={selectedSubmission.preferredDomainRecorded} />}
                  {selectedSubmission.jobAssistanceDomain && <DetailRow label="Job Assistance Domain" value={selectedSubmission.jobAssistanceDomain} />}
                  <DetailRow label="Preferred Month" value={selectedSubmission.preferredMonth} />
                  <DetailRow label="Mode" value={selectedSubmission.modeOfTraining} />
                </DetailSection>

                <DetailSection title="Payment">
                  <DetailRow label="Amount Paid" value={selectedSubmission.amountPaid} />
                  <DetailRow label="Pending Amount" value={selectedSubmission.pendingAmount || '-'} />
                  <DetailRow label="Total Fee" value={selectedSubmission.totalFee} />
                  <DetailRow label="Registration Date" value={selectedSubmission.registrationDate || '-'} />
                  <DetailRow label="Pending Date" value={selectedSubmission.pendingPaymentDate} />
                  {selectedSubmission.paymentScreenshotUrl && (
                    <a
                      href={selectedSubmission.paymentScreenshotUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-orange-50 text-orange-700 rounded-lg text-xs font-medium hover:bg-orange-100 transition-colors"
                    >
                      <Download className="w-3 h-3" /> View Payment Screenshot
                    </a>
                  )}
                </DetailSection>

                <DetailSection title="Other">
                  <DetailRow label="Executive" value={selectedSubmission.executiveName} />
                  <DetailRow label="Referrals" value={selectedSubmission.referFriends} />
                  <DetailRow label="Submitted" value={formatDate(selectedSubmission.createdAt)} />
                </DetailSection>

                {/* Status Toggle */}
                <div className="pt-3 border-t border-gray-100">
                  <button
                    onClick={() => toggleStatus(selectedSubmission.id, selectedSubmission.status)}
                    disabled={updatingId === selectedSubmission.id}
                    className={`w-full h-10 rounded-xl font-medium text-sm transition-all ${
                      selectedSubmission.status === 'PENDING'
                        ? 'bg-green-500 text-white hover:bg-green-600'
                        : 'bg-amber-500 text-white hover:bg-amber-600'
                    } disabled:opacity-50`}
                  >
                    {updatingId === selectedSubmission.id
                      ? 'Updating...'
                      : selectedSubmission.status === 'PENDING'
                        ? 'Mark as Onboarded'
                        : 'Mark as Pending'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">{title}</h4>
      <div className="space-y-1.5">{children}</div>
    </div>
  )
}

function DetailRow({ icon, label, value }: { icon?: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      {icon && <span className="text-gray-400 mt-0.5">{icon}</span>}
      <span className="text-gray-500 min-w-[100px]">{label}:</span>
      <span className="text-gray-900 font-medium break-all">{value}</span>
    </div>
  )
}
