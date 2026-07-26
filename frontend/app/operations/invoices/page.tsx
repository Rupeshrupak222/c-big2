'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Eye,
  Printer,
  Share2,
  Search,
  X,
  Download,
  Send,
  Mail,
  MessageCircle,
  RefreshCw,
} from 'lucide-react'
import { authFetch } from '@/lib/auth'
import { useToast, ToastContainer } from '@/components/ui/toast'

type InvoiceStudent = {
  id: string
  studentName: string
  studentEmail: string
  studentMobile: string
  courseName: string
  totalCourseFee: number
  paidAmount: number
  pendingAmount: number
  enrollmentDate: string
  channel: string
  status: string
  discount: number
  courseDuration: number | null
}

function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

function formatDate(dateStr: string) {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function generateInvoiceNumber(index: number) {
  const year = new Date().getFullYear()
  return `INV-${year}-${String(index + 1).padStart(5, '0')}`
}

export default function InvoicesPage() {
  const [students, setStudents] = useState<InvoiceStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [viewInvoice, setViewInvoice] = useState<InvoiceStudent | null>(null)
  const [shareOpen, setShareOpen] = useState<string | null>(null)
  const { toasts, addToast, removeToast } = useToast()
  const invoiceRef = useRef<HTMLDivElement>(null)

  // Close share dropdown when clicking anywhere
  useEffect(() => {
    function handleClickOutside() { setShareOpen(null) }
    if (shareOpen) {
      document.addEventListener('click', handleClickOutside)
      return () => document.removeEventListener('click', handleClickOutside)
    }
  }, [shareOpen])

  useEffect(() => {
    fetchStudents()
  }, [])

  async function fetchStudents() {
    setLoading(true)
    try {
      const res = await authFetch('/operations/dashboard')
      const data = await res.json()
      if (data.success && data.data) {
        // Only show fully paid students for invoice generation
        const paidStudents = data.data
          .filter((e: any) => Number(e.pendingAmount) === 0)
          .map((e: any) => ({
            id: e.id,
            studentName: e.studentName,
            studentEmail: e.studentEmail,
            studentMobile: e.studentMobile,
            courseName: e.courseName,
            totalCourseFee: e.totalCourseFee,
            paidAmount: e.paidAmount,
            pendingAmount: e.pendingAmount,
            enrollmentDate: e.date,
            channel: e.channel,
            status: e.status,
            discount: e.discount || 0,
            courseDuration: e.courseDuration || null,
          }))
        setStudents(paidStudents)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const filteredStudents = useMemo(() => {
    if (!searchQuery) return students
    const q = searchQuery.toLowerCase()
    return students.filter(s =>
      s.studentName.toLowerCase().includes(q) ||
      s.studentMobile.includes(q) ||
      s.courseName.toLowerCase().includes(q)
    )
  }, [students, searchQuery])

  function handlePrint(student: InvoiceStudent) {
    setViewInvoice(student)
    setTimeout(() => {
      window.print()
    }, 300)
  }

  function handleWhatsAppShare(student: InvoiceStudent) {
    // Download PDF first, then share via WhatsApp with text
    const message = [
      `📄 Invoice - ADYAPAN Edutech Pvt Ltd`,
      ``,
      `Student: ${student.studentName}`,
      `Course: ${student.courseName}`,
      `Total Fee: ${formatCurrency(student.totalCourseFee)}`,
      `Paid: ${formatCurrency(student.paidAmount)}`,
      `Status: PAID ✓`,
      ``,
      `Date: ${formatDate(student.enrollmentDate)}`,
      ``,
      `Download invoice: ${window.location.origin}/api/operations/invoice-pdf?id=${student.id}`,
      ``,
      `ADYAPAN Edutech Pvt Ltd`,
      `Phone: +91 81791 24566`,
    ].join('\n')

    let phone = student.studentMobile.trim().replace(/\D/g, '')
    if (phone.length === 10) phone = '91' + phone
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank')
    setShareOpen(null)
  }

  function handleEmailShare(student: InvoiceStudent) {
    const subject = `Invoice - ${student.courseName} - ADYAPAN Edutech Pvt Ltd`
    const body = [
      `Dear ${student.studentName},`,
      ``,
      `Please find your invoice details below:`,
      ``,
      `Course: ${student.courseName}`,
      `Total Fee: ${formatCurrency(student.totalCourseFee)}`,
      `Amount Paid: ${formatCurrency(student.paidAmount)}`,
      `Status: PAID ✓`,
      ``,
      `Date: ${formatDate(student.enrollmentDate)}`,
      ``,
      `Thank you for choosing ADYAPAN Edutech Pvt Ltd!`,
      ``,
      `Regards,`,
      `ADYAPAN Edutech Pvt Ltd`,
      `Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony,`,
      `Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008`,
      `Phone: +91 81791 24566`,
    ].join('\n')

    // Open Gmail compose directly
    const gmailUrl = `https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(student.studentEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    window.open(gmailUrl, '_blank')
    setShareOpen(null)
  }

  function handleBothShare(student: InvoiceStudent) {
    handleWhatsAppShare(student)
    setTimeout(() => handleEmailShare(student), 500)
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Invoices</h1>
          <p className="text-sm text-gray-500 mt-0.5">View, print and share invoices for fully paid students</p>
        </div>
        <Button size="sm" variant="outline" onClick={fetchStudents} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search student, course, phone..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr className="text-[10px] uppercase font-bold text-gray-500 tracking-wide">
                  <th className="px-4 py-3 text-left">S.N</th>
                  <th className="px-4 py-3 text-left">Invoice No</th>
                  <th className="px-4 py-3 text-left">Student Name</th>
                  <th className="px-4 py-3 text-left">Course</th>
                  <th className="px-4 py-3 text-right">Total Fee</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} className="text-center py-12 text-gray-400">Loading...</td></tr>
                ) : filteredStudents.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-12 text-gray-400">No fully paid students found</td></tr>
                ) : (
                  filteredStudents.map((student, idx) => (
                    <tr key={student.id} className="border-b hover:bg-orange-50/30 transition-colors">
                      <td className="px-4 py-3 text-gray-400 font-bold">{idx + 1}</td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-600">{generateInvoiceNumber(idx)}</td>
                      <td className="px-4 py-3 font-bold text-gray-900">{student.studentName}</td>
                      <td className="px-4 py-3 text-gray-700 max-w-[200px] truncate">{student.courseName}</td>
                      <td className="px-4 py-3 text-right font-semibold">{formatCurrency(student.totalCourseFee)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatCurrency(student.paidAmount)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">PAID</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5 relative">
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="View Invoice" onClick={() => setViewInvoice(student)}>
                            <Eye className="h-3.5 w-3.5 text-gray-600" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Print Invoice" onClick={() => handlePrint(student)}>
                            <Printer className="h-3.5 w-3.5 text-gray-600" />
                          </Button>
                          <div className="relative">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title="Share Invoice" onClick={(e) => { e.stopPropagation(); setShareOpen(shareOpen === student.id ? null : student.id) }}>
                              <Share2 className="h-3.5 w-3.5 text-gray-600" />
                            </Button>
                            {shareOpen === student.id && (
                              <div className="absolute right-0 top-8 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-2 min-w-[160px] space-y-1">
                                <button onClick={() => handleWhatsAppShare(student)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition-colors">
                                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp
                                </button>
                                <button onClick={() => handleEmailShare(student)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">
                                  <Mail className="h-3.5 w-3.5 text-blue-600" /> Email
                                </button>
                                <button onClick={() => handleBothShare(student)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-orange-50 hover:text-orange-700 rounded-lg transition-colors">
                                  <Send className="h-3.5 w-3.5 text-orange-600" /> Both
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Invoice Preview Modal */}
      {viewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:p-0 invoice-print-area">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm print:hidden" onClick={() => setViewInvoice(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto print:max-w-none print:max-h-none print:rounded-none print:shadow-none print:overflow-visible">
            {/* Modal Header - hidden during print */}
            <div className="flex items-center justify-between px-6 py-4 border-b print:hidden">
              <h3 className="text-lg font-bold text-gray-900">Invoice Preview</h3>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={(e) => { e.stopPropagation(); setShareOpen(shareOpen === viewInvoice.id ? null : viewInvoice.id) }}>
                  <Share2 className="h-3.5 w-3.5" /> Share
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={async () => {
                  try {
                    const res = await authFetch('/operations/invoice-pdf', {
                      method: 'POST',
                      body: JSON.stringify({ enrollmentId: viewInvoice.id }),
                    })
                    const blob = await res.blob()
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `invoice-${viewInvoice.studentName}.pdf`
                    a.click()
                    URL.revokeObjectURL(url)
                  } catch (err) {
                    console.error(err)
                  }
                }}>
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <Button size="sm" className="gap-1.5 text-xs bg-orange-500 hover:bg-orange-600 text-white" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
                <button onClick={() => setViewInvoice(null)} className="text-gray-400 hover:text-gray-600 ml-1">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Share dropdown in modal */}
            {shareOpen === viewInvoice.id && (
              <div className="absolute right-6 top-14 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-2 min-w-[160px] space-y-1 print:hidden">
                <button onClick={() => handleWhatsAppShare(viewInvoice)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition-colors">
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" /> WhatsApp
                </button>
                <button onClick={() => handleEmailShare(viewInvoice)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">
                  <Mail className="h-3.5 w-3.5 text-blue-600" /> Email
                </button>
                <button onClick={() => handleBothShare(viewInvoice)} className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-orange-50 hover:text-orange-700 rounded-lg transition-colors">
                  <Send className="h-3.5 w-3.5 text-orange-600" /> Both
                </button>
              </div>
            )}

            {/* Invoice Content */}
            <div ref={invoiceRef} className="p-8 print:p-12 relative">
              {/* Company Header with Logo */}
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-start gap-3">
                  <img src="/newlogo.png" alt="Adyapan" className="w-10 h-10 object-contain flex-shrink-0" />
                  <div>
                    <h1 className="text-xl font-bold text-orange-600">ADYAPAN Edutech Pvt Ltd</h1>
                    <p className="text-[10px] text-gray-500 mt-0.5 max-w-[280px] leading-relaxed">
                      Sattva Magnus, behind Reliance Bazaar Shaikpet, Sabza Colony, Ambedkar Nagar, Toli Chowki, Hyderabad, Telangana 500008
                    </p>
                    <p className="text-[10px] text-gray-500">Phone: +91 81791 24566</p>
                  </div>
                </div>
                <div className="text-right">
                  <h2 className="text-2xl font-bold text-blue-800">TAX INVOICE</h2>
                  <p className="text-xs text-gray-600 mt-1 font-mono">{generateInvoiceNumber(filteredStudents.indexOf(viewInvoice))}</p>
                  <Badge className="mt-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 border-emerald-200">
                    PAID
                  </Badge>
                </div>
              </div>

              <div className="h-1 bg-gradient-to-r from-blue-600 to-blue-400 rounded mb-8" />

              {/* Bill To & Invoice Details */}
              <div className="flex justify-between mb-8">
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Bill To</p>
                  <p className="font-bold text-gray-900">{viewInvoice.studentName}</p>
                  <p className="text-sm text-gray-600">{viewInvoice.studentEmail}</p>
                  <p className="text-sm text-gray-600">{viewInvoice.studentMobile}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Invoice Details</p>
                  <p className="text-sm text-gray-700">Date: <strong>{formatDate(viewInvoice.enrollmentDate)}</strong></p>
                  <p className="text-sm text-gray-700">Channel: <strong>{viewInvoice.channel}</strong></p>
                </div>
              </div>

              {/* Items Table */}
              <div className="rounded-lg overflow-hidden border border-gray-200 mb-8">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-orange-500 text-white text-xs font-bold">
                      <th className="px-4 py-2.5 text-left">S.No</th>
                      <th className="px-4 py-2.5 text-left">Course Name</th>
                      <th className="px-4 py-2.5 text-center">Duration</th>
                      <th className="px-4 py-2.5 text-right">Rate</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="px-4 py-3 text-gray-600">1</td>
                      <td className="px-4 py-3 font-medium text-gray-900">{viewInvoice.courseName}</td>
                      <td className="px-4 py-3 text-center text-gray-600">{viewInvoice.courseDuration ? `${viewInvoice.courseDuration} days` : '-'}</td>
                      <td className="px-4 py-3 text-right text-gray-900">{formatCurrency(viewInvoice.totalCourseFee + viewInvoice.discount)}</td>
                      <td className="px-4 py-3 text-right font-bold text-gray-900">{formatCurrency(viewInvoice.totalCourseFee + viewInvoice.discount)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Summary */}
              <div className="flex justify-end mb-8 relative">
                <img src="/paid.png" alt="PAID" className="absolute right-4 top-0 w-36 h-36 object-contain opacity-30 pointer-events-none" />
                <div className="w-64 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal:</span>
                    <span className="font-medium">{formatCurrency(viewInvoice.totalCourseFee + viewInvoice.discount)}</span>
                  </div>
                  {viewInvoice.discount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Discount:</span>
                      <span className="font-medium text-red-500">- {formatCurrency(viewInvoice.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Amount Paid:</span>
                    <span className="font-medium text-emerald-600">{formatCurrency(viewInvoice.paidAmount)}</span>
                  </div>
                  <div className="border-t pt-2 mt-2">
                    <div className="flex justify-between">
                      <span className="font-bold text-blue-800">Grand Total:</span>
                      <span className="font-bold text-blue-800 text-lg">{formatCurrency(viewInvoice.paidAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t pt-6 mt-8">
                <div className="flex justify-between items-end">
                  <p className="text-xs text-gray-400 italic">Thank you for choosing ADYAPAN Edutech!</p>
                  <div className="text-right">
                    <p className="text-xs text-gray-500 mb-6">Authorized Signature</p>
                    <p className="text-sm font-bold text-orange-600">ADYAPAN Edutech Pvt Ltd</p>
                  </div>
                </div>
                <p className="text-center text-[10px] text-gray-400 mt-6 border-t pt-3">
                  This is a computer generated receipt and does not require a physical signature.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
