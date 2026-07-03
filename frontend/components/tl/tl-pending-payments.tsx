"use client"

import React, { useEffect, useState, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Copy,
  Link2,
  RefreshCw,
  Send,
  Search,
  XCircle,
  Clock,
  CheckCircle2,
  Plus,
  User,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { formatCurrency } from '@/lib/utils'
import { ToastContainer, useToast } from '@/components/ui/toast'

type PendingLink = {
  id: string
  amount: number
  status: string
  feeType: string
  sentVia: string | null
  sentAt: string | null
  linkUrl: string | null
  expiresAt: string | null
  createdAt: string
  studentName: string
  studentMobile: string
  studentEmail: string
  courseName: string
  totalCourseFee: number
  paidAmount: number
  pendingAmount: number
}

type EnrollmentForLink = {
  id: string
  studentName: string
  studentMobile: string
  studentEmail: string
  courseName: string
  totalCourseFee: number
  paidAmount: number
  pendingAmount: number
}

function whatsappPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  return digits
}

export function TLPendingPayments() {
  const [links, setLinks] = useState<PendingLink[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [enrollmentId, setEnrollmentId] = useState('')
  const [creating, setCreating] = useState(false)
  const { toasts, addToast, removeToast } = useToast()

  // Student picker state
  const [students, setStudents] = useState<EnrollmentForLink[]>([])
  const [studentSearch, setStudentSearch] = useState('')
  const [selectedStudent, setSelectedStudent] = useState<EnrollmentForLink | null>(null)
  const [showDropdown, setShowDropdown] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const filteredStudents = students.filter(s =>
    s.studentName.toLowerCase().includes(studentSearch.toLowerCase()) ||
    s.studentMobile.includes(studentSearch) ||
    s.courseName.toLowerCase().includes(studentSearch.toLowerCase())
  ).filter(s => Number(s.pendingAmount) > 0)

  useEffect(() => {
    loadLinks()
    loadStudents()
  }, [])

  // Auto-refresh when user returns to this tab
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') loadLinks()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Silent poll every 30 seconds to catch payments done by Operations team
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadLinks()
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function loadStudents() {
    try {
      const res = await authFetch('/team-leader/students')
      const data = await res.json()
      if (res.ok && data.students) {
        setStudents(data.students.map((s: any) => ({
          id: s.id,
          studentName: s.name,
          studentMobile: s.phone || '',
          studentEmail: s.email || '',
          courseName: s.courseName,
          totalCourseFee: Number(s.amount || 0),
          paidAmount: Number(s.paidAmount || 0),
          pendingAmount: Number(s.amount || 0) - Number(s.paidAmount || 0),
        })))
      }
    } catch {
      // silently fail — students list is a convenience, not critical
    }
  }

  async function loadLinks() {
    setLoading(true)
    try {
      const response = await authFetch('/team-leader/pending-payment-links')
      const data = await response.json()
      if (response.ok && data.links) {
        setLinks(data.links)
      }
    } catch (err) {
      addToast({ title: 'Error', description: 'Failed to load pending links.', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  async function handleCreateLink() {
    const finalEnrollmentId = selectedStudent?.id || enrollmentId.trim()
    if (!finalEnrollmentId) {
      addToast({ title: 'Missing', description: 'Please select a student or enter an Enrollment ID.', type: 'error' })
      return
    }
    setCreating(true)
    try {
      const body: Record<string, unknown> = {
        enrollmentId: finalEnrollmentId,
        paymentBaseUrl: window.location.origin,
      }
      // Amount is auto-calculated by backend based on course installment rules
      // TL does not need to enter custom amount
      const response = await authFetch('/team-leader/pending-payment-link', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Failed to create link')

      addToast({ title: 'Link Created', description: `Payment link for ${formatCurrency(data.amount)} generated.`, type: 'success' })
      setShowCreateModal(false)
      setEnrollmentId('')
      setSelectedStudent(null)
      setStudentSearch('')
      await loadLinks()
    } catch (err) {
      addToast({ title: 'Error', description: err instanceof Error ? err.message : 'Failed', type: 'error' })
    } finally {
      setCreating(false)
    }
  }

  async function handleCopyLink(linkUrl: string) {
    await navigator.clipboard.writeText(linkUrl)
    addToast({ title: 'Copied', description: 'Link copied to clipboard.', type: 'success' })
  }

  function handleWhatsappShare(link: PendingLink) {
    if (!link.linkUrl) return
    const message = [
      `Hi ${link.studentName},`,
      `Your pending payment of ${formatCurrency(link.amount)} for ${link.courseName} is due.`,
      `Pay here: ${link.linkUrl}`,
      '',
      '- Adyapan Team',
    ].join('\n')
    window.open(`https://wa.me/${whatsappPhone(link.studentMobile)}?text=${encodeURIComponent(message)}`, '_blank')
  }

  async function handleCancelLink(linkId: string) {
    try {
      const response = await authFetch(`/team-leader/payment-links/${linkId}/cancel`, { method: 'POST' })
      if (!response.ok) throw new Error('Cancel failed')
      addToast({ title: 'Cancelled', description: 'Payment link cancelled.', type: 'info' })
      await loadLinks()
    } catch (err) {
      addToast({ title: 'Error', description: 'Failed to cancel link.', type: 'error' })
    }
  }

  const filteredLinks = links.filter(link =>
    link.studentName.toLowerCase().includes(search.toLowerCase()) ||
    link.courseName.toLowerCase().includes(search.toLowerCase()) ||
    link.studentMobile.includes(search)
  )

  const statusIcon = (status: string) => {
    switch (status) {
      case 'ACTIVE': return <Clock className="h-3.5 w-3.5 text-yellow-500" />
      case 'PAID': return <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
      case 'EXPIRED': return <Clock className="h-3.5 w-3.5 text-gray-400" />
      case 'CANCELLED': return <XCircle className="h-3.5 w-3.5 text-red-400" />
      default: return null
    }
  }

  const statusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-yellow-50 text-yellow-700'
      case 'PAID': return 'bg-green-50 text-green-700'
      case 'EXPIRED': return 'bg-gray-100 text-gray-600'
      case 'CANCELLED': return 'bg-red-50 text-red-600'
      default: return 'bg-gray-100 text-gray-600'
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Pending Payment Links</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage balance payment links for students.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadLinks} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Link
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border border-gray-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs text-gray-400 uppercase font-semibold">Active Links</p>
            <p className="text-xl font-bold text-yellow-600 mt-1">
              {links.filter(l => l.status === 'ACTIVE').length}
            </p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs text-gray-400 uppercase font-semibold">Total Pending Amount</p>
            <p className="text-xl font-bold text-orange-600 mt-1">
              {formatCurrency(links.filter(l => l.status === 'ACTIVE').reduce((sum, l) => sum + l.amount, 0))}
            </p>
          </CardContent>
        </Card>
        <Card className="border border-gray-200 bg-white">
          <CardContent className="p-4">
            <p className="text-xs text-gray-400 uppercase font-semibold">Paid Links</p>
            <p className="text-xl font-bold text-green-600 mt-1">
              {links.filter(l => l.status === 'PAID').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <Input
          placeholder="Search by student, course, or mobile..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Links Table */}
      <Card className="border border-gray-200 bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {['Student', 'Course', 'Amount', 'Pending', 'Status', 'Created', 'Actions'].map(h => (
                    <th key={h} className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredLinks.map(link => (
                  <tr key={link.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-4">
                      <p className="text-sm font-medium text-gray-900">{link.studentName}</p>
                      <p className="text-xs text-gray-400">{link.studentMobile}</p>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">{link.courseName}</td>
                    <td className="py-3 px-4 text-sm font-semibold text-orange-600">{formatCurrency(link.amount)}</td>
                    <td className="py-3 px-4 text-sm text-gray-600">{formatCurrency(link.pendingAmount)}</td>
                    <td className="py-3 px-4">
                      <Badge className={`text-[10px] border-0 flex items-center gap-1 w-fit ${statusColor(link.status)}`}>
                        {statusIcon(link.status)}
                        {link.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400">
                      {new Date(link.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </td>
                    <td className="py-3 px-4">
                      {link.status === 'ACTIVE' && link.linkUrl && (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0"
                            onClick={() => handleCopyLink(link.linkUrl!)}
                            title="Copy link"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-green-600"
                            onClick={() => handleWhatsappShare(link)}
                            title="Send on WhatsApp"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-red-500"
                            onClick={() => handleCancelLink(link.id)}
                            title="Cancel link"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredLinks.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              {loading ? 'Loading...' : 'No pending payment links found'}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <Card className="w-full max-w-md mx-4 bg-white shadow-xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">Generate Pending Payment Link</h2>
                <Button variant="ghost" size="sm" onClick={() => {
                  setShowCreateModal(false)
                  setSelectedStudent(null)
                  setStudentSearch('')
                  setEnrollmentId('')
                }}>
                  <XCircle className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-gray-700">Select Student</label>

                  {/* Selected student pill */}
                  {selectedStudent ? (
                    <div className="mt-1.5 flex items-center justify-between rounded-lg border border-orange-300 bg-orange-50 px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <User className="h-4 w-4 text-orange-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{selectedStudent.studentName}</p>
                          <p className="text-xs text-gray-500 truncate">{selectedStudent.courseName} · Pending: {formatCurrency(selectedStudent.pendingAmount)}</p>
                        </div>
                      </div>
                      <button
                        onClick={() => { setSelectedStudent(null); setStudentSearch('') }}
                        className="ml-2 shrink-0 text-gray-400 hover:text-red-500"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    /* Search dropdown */
                    <div ref={dropdownRef} className="relative mt-1.5">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                        <input
                          type="text"
                          className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-4 text-sm placeholder:text-gray-400 focus:border-orange-400 focus:outline-none focus:ring-1 focus:ring-orange-400"
                          placeholder="Search by name, phone or course..."
                          value={studentSearch}
                          onFocus={() => setShowDropdown(true)}
                          onChange={e => { setStudentSearch(e.target.value); setShowDropdown(true) }}
                        />
                      </div>
                      {showDropdown && (
                        <div className="absolute z-50 mt-1 w-full rounded-lg border border-gray-200 bg-white shadow-lg max-h-52 overflow-y-auto">
                          {filteredStudents.length === 0 ? (
                            <p className="py-4 text-center text-xs text-gray-400">
                              {students.length === 0 ? 'Loading students...' : 'No students with pending balance'}
                            </p>
                          ) : (
                            filteredStudents.map(s => (
                              <button
                                key={s.id}
                                type="button"
                                className="w-full px-3 py-2.5 text-left hover:bg-orange-50 border-b border-gray-50 last:border-0"
                                onClick={() => {
                                  setSelectedStudent(s)
                                  setEnrollmentId(s.id)
                                  setStudentSearch('')
                                  setShowDropdown(false)
                                }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-900 truncate">{s.studentName}</p>
                                    <p className="text-xs text-gray-500 truncate">{s.courseName} · {s.studentMobile}</p>
                                  </div>
                                  <span className="shrink-0 text-xs font-semibold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                                    {formatCurrency(s.pendingAmount)}
                                  </span>
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Fallback manual input */}
                  {!selectedStudent && (
                    <div className="mt-2">
                      <p className="text-xs text-gray-400 mb-1">Or paste Enrollment ID manually:</p>
                      <Input
                        placeholder="Enrollment ID"
                        value={enrollmentId}
                        onChange={e => setEnrollmentId(e.target.value)}
                        className="text-sm"
                      />
                    </div>
                  )}
                </div>
                <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
                  <p className="text-xs font-medium text-blue-800">Installment Info</p>
                  <ul className="text-xs text-blue-700 mt-1 space-y-0.5 list-disc list-inside">
                    <li>All courses except ₹15,000 — full pending amount in one payment</li>
                    <li>₹15,000 course — two installments of ₹6,500 each</li>
                    <li>Offline / high-value courses — handled by operations team</li>
                  </ul>
                  <p className="text-xs text-blue-600 mt-1.5">Amount is calculated automatically based on the course.</p>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => {
                  setShowCreateModal(false)
                  setSelectedStudent(null)
                  setStudentSearch('')
                  setEnrollmentId('')
                }} className="flex-1">
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                  onClick={handleCreateLink}
                  disabled={creating}
                >
                  <Link2 className="h-4 w-4 mr-2" />
                  {creating ? 'Creating...' : 'Generate Link'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
