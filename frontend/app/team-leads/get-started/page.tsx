'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  BookOpen, Copy, Check, Loader2, Search, Link2, Users,
  Calendar, Mail, Phone, ChevronLeft, ChevronRight, Eye, X,
  User, GraduationCap, Building2, Clock, CheckCircle2, Download, FileText, ExternalLink,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'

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

export default function TLGetStartedPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [trackingLink, setTrackingLink] = useState('')
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [copied, setCopied] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [downloadingPDF, setDownloadingPDF] = useState(false)

  const loadSubmissions = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' })
      if (search.trim()) params.set('search', search.trim())
      if (statusFilter) params.set('status', statusFilter)
      const res = await authFetch(`/team-leader/get-started-submissions?${params}`)
      const data = await res.json()
      if (data.success) {
        setSubmissions(data.submissions || [])
        setTotal(data.pagination?.total || 0)
        setTotalPages(data.pagination?.totalPages || 1)
        setTrackingLink(data.trackingLink || '')
      }
    } catch {}
    finally { setLoading(false) }
  }, [page, search, statusFilter])

  useEffect(() => { loadSubmissions() }, [loadSubmissions])

  function copyLink() {
    const fullLink = `${window.location.origin}${trackingLink}`
    navigator.clipboard.writeText(fullLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function toggleStatus(id: string, currentStatus: string) {
    const newStatus = currentStatus === 'PENDING' ? 'ONBOARDED' : 'PENDING'
    setUpdatingId(id)
    try {
      const res = await authFetch(`/team-leader/get-started-submissions/${id}/status`, {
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

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPage(1)
    loadSubmissions()
  }

  async function handleDownloadPDF(sub: Submission) {
    setDownloadingPDF(true)
    try {
      const { jsPDF } = await import('jspdf')
      const pdf = new jsPDF('portrait', 'mm', 'a4')
      const pageWidth = pdf.internal.pageSize.getWidth()
      const margin = 15
      const contentWidth = pageWidth - margin * 2
      let y = margin

      // Load logo
      const logoBase64 = await new Promise<string>((resolve) => {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => {
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          c.getContext('2d')!.drawImage(img, 0, 0)
          resolve(c.toDataURL('image/png'))
        }
        img.onerror = () => resolve('')
        img.src = '/newlogo.png'
      })

      // Header with logo
      if (logoBase64) {
        pdf.addImage(logoBase64, 'PNG', margin, y, 12, 12)
      }
      pdf.setFontSize(16)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(31, 41, 55)
      pdf.text('ADYAPAN', margin + 15, y + 5)
      pdf.setFontSize(8)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(107, 114, 128)
      pdf.text('Student Registration Report', margin + 15, y + 10)

      // Date on right
      pdf.setFontSize(8)
      pdf.text(
        `Generated: ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
        pageWidth - margin, y + 5, { align: 'right' }
      )
      y += 18

      // Divider
      pdf.setDrawColor(229, 231, 235)
      pdf.setLineWidth(0.3)
      pdf.line(margin, y, pageWidth - margin, y)
      y += 8

      // Student name as title
      pdf.setFontSize(14)
      pdf.setFont('helvetica', 'bold')
      pdf.setTextColor(31, 41, 55)
      pdf.text(sub.name, margin, y)
      y += 5

      // Status badge
      pdf.setFontSize(9)
      pdf.setFont('helvetica', 'normal')
      if (sub.status === 'ONBOARDED') {
        pdf.setTextColor(21, 128, 61)
        pdf.text('Status: Onboarded', margin, y)
      } else {
        pdf.setTextColor(180, 83, 9)
        pdf.text('Status: Pending', margin, y)
      }
      y += 10

      // Helper to draw section
      const drawSection = (title: string, rows: { label: string; value: string }[]) => {
        // Section title
        pdf.setFontSize(10)
        pdf.setFont('helvetica', 'bold')
        pdf.setTextColor(249, 115, 22) // orange
        pdf.text(title, margin, y)
        y += 1
        pdf.setDrawColor(249, 115, 22)
        pdf.setLineWidth(0.4)
        pdf.line(margin, y, margin + pdf.getTextWidth(title), y)
        y += 5

        // Rows
        rows.forEach(row => {
          if (y > 270) {
            pdf.addPage()
            y = margin
          }
          pdf.setFontSize(9)
          pdf.setFont('helvetica', 'normal')
          pdf.setTextColor(107, 114, 128)
          pdf.text(`${row.label}:`, margin, y)
          pdf.setFont('helvetica', 'bold')
          pdf.setTextColor(31, 41, 55)
          pdf.text(row.value || '-', margin + 45, y)
          y += 6
        })
        y += 4
      }

      // Personal Information
      drawSection('Personal Information', [
        { label: 'Name', value: sub.name },
        { label: 'Email', value: sub.email },
        { label: 'Contact', value: sub.contactNumber },
        { label: 'WhatsApp', value: sub.whatsappNumber },
      ])

      // Academic Details
      drawSection('Academic Details', [
        { label: 'College', value: sub.collegeName },
        { label: 'Field of Study', value: sub.fieldOfStudy },
        { label: 'Year', value: sub.yearOfStudy },
      ])

      // Course Preferences
      const courseRows: { label: string; value: string }[] = [
        { label: 'Session Type', value: sub.sessionType },
      ]
      if (sub.preferredDomainLive) courseRows.push({ label: 'Domain (Live)', value: sub.preferredDomainLive })
      if (sub.preferredDomainRecorded) courseRows.push({ label: 'Domain (Recorded)', value: sub.preferredDomainRecorded })
      courseRows.push({ label: 'Preferred Month', value: sub.preferredMonth })
      courseRows.push({ label: 'Mode of Training', value: sub.modeOfTraining })
      drawSection('Course Preferences', courseRows)

      // Payment Details
      drawSection('Payment Details', [
        { label: 'Amount Paid', value: sub.amountPaid },
        { label: 'Pending Amount', value: sub.pendingAmount || '-' },
        { label: 'Total Fee', value: sub.totalFee },
        { label: 'Registration Date', value: sub.registrationDate || '-' },
        { label: 'Pending Date', value: sub.pendingPaymentDate || '-' },
      ])

      // Other Details
      drawSection('Other Details', [
        { label: 'Executive', value: sub.executiveName },
        { label: 'Referrals', value: sub.referFriends },
        { label: 'Submitted On', value: formatDate(sub.createdAt) },
      ])

      // Footer
      const pageHeight = pdf.internal.pageSize.getHeight()
      pdf.setFontSize(7)
      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(156, 163, 175)
      pdf.text('This is a system-generated report from Adyapan CRM.', margin, pageHeight - 10)
      pdf.text(`Report ID: ${sub.id}`, pageWidth - margin, pageHeight - 10, { align: 'right' })

      // Save
      const fileName = `${sub.name.replace(/\s+/g, '_')}_Registration_Report.pdf`
      pdf.save(fileName)
    } catch (err) {
      console.error('Failed to generate PDF:', err)
    } finally {
      setDownloadingPDF(false)
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Get Started Submissions</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Registrations captured through your tracking link
          </p>
        </div>
        <Badge className="border-0 bg-orange-50 text-orange-700 text-sm px-3 py-1 self-start">
          {total} Total Submissions
        </Badge>
      </div>

      {/* Tracking Link Card */}
      {trackingLink && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="border-orange-200 bg-gradient-to-r from-orange-50 to-amber-50">
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                    <Link2 className="w-5 h-5 text-orange-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900">Your Permanent Tracking Link</p>
                    <p className="text-xs text-gray-600 truncate mt-0.5">
                      {typeof window !== 'undefined' ? window.location.origin : ''}{trackingLink}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button
                    onClick={copyLink}
                    className={`flex-shrink-0 ${copied ? 'bg-green-500 hover:bg-green-600' : 'bg-orange-500 hover:bg-orange-600'} text-white`}
                    size="sm"
                  >
                    {copied ? <><Check className="w-4 h-4 mr-1.5" />Copied!</> : <><Copy className="w-4 h-4 mr-1.5" />Copy Link</>}
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="flex-shrink-0 border-orange-300 text-orange-700 hover:bg-orange-100"
                  >
                    <a href={trackingLink} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-1.5" />
                      Open Form
                    </a>
                  </Button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-3">
                Share this link with students. All registrations through this link will appear here automatically.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Filters */}
      <Card className="border border-gray-100">
        <CardContent className="p-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <div className="flex gap-2">
              {['', 'PENDING', 'ONBOARDED'].map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setStatusFilter(s); setPage(1) }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    statusFilter === s
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {s === '' ? 'All' : s === 'PENDING' ? 'Pending' : 'Onboarded'}
                </button>
              ))}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Submissions Table */}
      <Card className="border border-gray-100">
        <CardHeader className="border-b border-gray-100 pb-3">
          <CardTitle className="flex items-center gap-2 text-base font-bold">
            <BookOpen className="w-4 h-4 text-orange-500" />
            Submissions
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <AdyapanLoader message="Loading submissions" />
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center py-16 px-4">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-600">No submissions found</p>
              <p className="text-xs text-gray-400 mt-1">
                {search || statusFilter ? 'Try adjusting your filters' : 'Share your tracking link to start receiving submissions'}
              </p>
            </div>
          ) : (
            <>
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

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500">
                    Page {page} of {totalPages} ({total} total)
                  </p>
                  <div className="flex gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage(p => p - 1)}
                      className="h-8 w-8 p-0"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage(p => p + 1)}
                      className="h-8 w-8 p-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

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
              <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
                <h3 className="font-bold text-gray-900">Submission Details</h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownloadPDF(selectedSubmission)}
                    disabled={downloadingPDF}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
                    title="Download PDF Report"
                  >
                    {downloadingPDF ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                    {downloadingPDF ? 'Generating...' : 'Download PDF'}
                  </button>
                  <button onClick={() => setSelectedSubmission(null)} className="p-1 hover:bg-gray-100 rounded-lg">
                    <X className="w-5 h-5 text-gray-500" />
                  </button>
                </div>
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
