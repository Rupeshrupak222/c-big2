"use client"
import React, { useState, useEffect } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Search, RefreshCw, GraduationCap, Users, Phone, Mail, MapPin, Building, Plus, Pencil } from 'lucide-react'
import { AnimatedDownloadButton } from '@/components/ui/animated-download-button'
import { AdyapanLoader } from '@/components/ui/adyapan-loader'
import { formatCurrency } from '@/lib/utils'
import { authFetch } from '@/lib/auth'
import { useToast, ToastContainer } from '@/components/ui/toast'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import { getSaleWorkflowLabel, getSaleWorkflowStatus, type SaleDeletionRecord } from '@/lib/sales-api'

interface StudentRow {
  id: string
  enrollmentId?: string
  courseId?: string
  studentCode: string | null
  name: string
  email: string
  phone: string
  courseName: string
  duration: number
  program: string
  place: string
  collegeName: string
  courseStartDate?: string
  courseMode?: string
  dueDate?: string | null
  salespersonId?: string
  assignedMember: string
  paymentStatus: 'paid' | 'partial' | 'pending'
  rawPaymentStatus?: string
  saleStatus?: string
  paymentMode?: string
  enrolledAt: string
  amount: number
  paidAmount: number
  discount: number
}

export function TLStudents({
  fetchEndpoint = '/team-leader/students',
  addEndpoint = '/team-leader/students/manual',
}: {
  fetchEndpoint?: string
  addEndpoint?: string
} = {}) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('')
  const [showMiddleDrop, setShowMiddleDrop] = useState(false)
  const [showRefund, setShowRefund] = useState(false)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedStudent, setSelectedStudent] = useState<StudentRow | null>(null)
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const canEditStudents = fetchEndpoint === '/team-leader/students'
  const [addForm, setAddForm] = useState({ name: '', email: '', phone: '', courseName: '', duration: '', program: '', place: '', collegeName: '', batch: '', amount: '', pendingAmount: '', discount: '', paymentMode: 'online' as 'online' | 'offline' | 'job_assistance', salespersonId: '', enrollmentDate: '' })
  const [addSubmitting, setAddSubmitting] = useState(false)
  const [courses, setCourses] = useState<{ id: string; name: string; price: number; category: string }[]>([])
  const [teamMembers, setTeamMembers] = useState<{ id: string; name: string }[]>([])
  const [courseOtherMode, setCourseOtherMode] = useState(false)
  const { toasts, addToast, removeToast } = useToast()

  // Fetch courses for dropdown
  useEffect(() => {
    authFetch('/courses').then(r => r.json()).then(data => {
      if (data.success && data.courses) setCourses(data.courses)
      else if (Array.isArray(data)) setCourses(data)
    }).catch(() => {})
  }, [])

  // Fetch team members for POC dropdown
  useEffect(() => {
    authFetch('/team-leader/team-members').then(r => r.json()).then(data => {
      const members = data.success ? (data.members || data.teamMembers || []) : (Array.isArray(data) ? data : [])
      setTeamMembers(members.map((m: any) => ({ id: m.id, name: m.name })))
    }).catch(() => {})
  }, [])

  async function fetchStudents() {
    setLoading(true)
    try {
      const res = await authFetch(fetchEndpoint)
      const data = await res.json()
      if (data.success) {
        // Normalize: /team-leader/students returns {name, email, phone, ...}
        // /sales/my-students returns formatEnrollment shape {studentName, studentEmail, studentMobile, ...}
        const rows = (data.students || []).map((s: any) => ({
          id:            s.id,
          enrollmentId:  s.enrollmentId ?? s.id,
          courseId:      s.courseId ?? '',
          studentCode:   s.studentCode ?? null,
          name:          s.name ?? s.studentName ?? '',
          email:         s.email ?? s.studentEmail ?? '',
          phone:         s.phone ?? s.studentMobile ?? '',
          courseName:    s.courseName ?? '',
          duration:      s.duration ?? s.courseDurationDays ?? 0,
          program:       s.program ?? s.courseCategory ?? '',
          place:         s.place ?? '',
          collegeName:   s.collegeName ?? '',
          assignedMember: s.assignedMember ?? s.salespersonName ?? '',
          middleDrop:    s.middleDrop ?? false,
          refund:        s.refund ?? false,
          refundAmount:  s.refundAmount ?? 0,
          rawPaymentStatus: s.rawPaymentStatus ?? (typeof s.paymentStatus === 'string' ? s.paymentStatus.toUpperCase() : 'PENDING'),
          saleStatus:    s.saleStatus ?? undefined,
          paymentMode:   s.paymentMode ?? 'offline',
          courseStartDate: s.courseStartDate ?? undefined,
          courseMode:    s.courseMode ?? 'offline',
          dueDate:       s.dueDate ?? null,
          salespersonId: s.salespersonId ?? '',
          paymentStatus: (() => {
            const total = s.amount ?? s.totalCourseFee ?? 0
            const paid = s.paidAmount ?? 0
            const discount = s.discount ?? 0
            const effectiveTotal = Math.max(total - discount, 0)
            if (paid >= effectiveTotal && effectiveTotal > 0) return 'paid'
            if (s.paymentStatus === 'PAID' || s.paymentStatus === 'paid') return 'paid'
            return 'pending'
          })() as 'paid' | 'pending' | 'partial',
          enrolledAt:    s.enrolledAt ?? s.enrollmentDate ?? s.createdAt ?? '',
          amount:        s.amount ?? s.totalCourseFee ?? 0,
          paidAmount:    s.paidAmount ?? 0,
          discount:      s.discount ?? 0,
        }))
        setStudents(rows)
      }
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchStudents() }, [])

  const filtered = students.filter(s => {
    const ms = s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.courseName.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase()) ||
      s.phone.includes(search) ||
      s.collegeName.toLowerCase().includes(search.toLowerCase())
    const mm = !monthFilter || (s.enrolledAt && new Date(s.enrolledAt).toISOString().slice(0, 7) === monthFilter)
    // Middle Drop / Refund filters
    if (showMiddleDrop) return ms && mm && (s as any).middleDrop === true
    if (showRefund) return ms && mm && (s as any).refund === true
    const mf = statusFilter === 'all' || s.paymentStatus === statusFilter
    return ms && mf && mm
  })

  // Pagination
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25
  const pageCount = Math.ceil(filtered.length / PAGE_SIZE)
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  useEffect(() => { setPage(1) }, [search, statusFilter])

  function handleExport() {
    const rows = [['Name','Email','Phone','Course','Duration (days)','Program','Place','College','Assigned To','Payment','Enrolled','Amount']]
    filtered.forEach(s => rows.push([s.name, s.email, s.phone, s.courseName, String(s.duration), s.program, s.place, s.collegeName, s.assignedMember, s.paymentStatus, new Date(s.enrolledAt).toLocaleDateString(), String(s.amount)]))
    const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'team-students.csv'; a.click()
    addToast({ title: 'Exported', description: 'team-students.csv downloaded.', type: 'success' })
  }

  async function handleManualAdd() {
    if (!addForm.name.trim() || !addForm.email.trim() || !addForm.phone.trim() || !addForm.courseName.trim() || !addForm.program.trim() || !addForm.duration.trim() || !addForm.amount.trim()) {
      addToast({ title: 'Error', description: 'Name, Email, Phone, Course, Program, Duration and Total Fee are required.', type: 'error' })
      return
    }
    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addForm.email.trim())) {
      addToast({ title: 'Invalid Email', description: 'Please enter a valid email address.', type: 'error' })
      return
    }
    // Validate phone is exactly 10 digits
    if (!/^\d{10}$/.test(addForm.phone.trim())) {
      addToast({ title: 'Invalid Phone', description: 'Phone number must be exactly 10 digits.', type: 'error' })
      return
    }
    setAddSubmitting(true)
    try {
      // paidAmount defaults to full amount if not specified
      const paidAmount = addForm.pendingAmount !== '' ? addForm.pendingAmount : addForm.amount
      const res = await authFetch(addEndpoint, {
        method: 'POST',
        body: JSON.stringify({ ...addForm, paidAmount, discount: addForm.discount || '0' }),
      })
      const data = await res.json()
      if (data.success) {
        addToast({ title: 'Student Added', description: `${addForm.name} has been added.`, type: 'success' })
        setAddForm({ name: '', email: '', phone: '', courseName: '', duration: '', program: '', place: '', collegeName: '', batch: '', amount: '', pendingAmount: '', discount: '', paymentMode: 'online', salespersonId: '', enrollmentDate: '' })
        setCourseOtherMode(false)
        setAddOpen(false)
        fetchStudents()
      } else {
        addToast({ title: 'Error', description: data.message || 'Failed to add student.', type: 'error' })
      }
    } catch (e) { addToast({ title: 'Error', description: 'Network error.', type: 'error' }) }
    finally { setAddSubmitting(false) }
  }

  function openEditStudent(s: StudentRow) {
    setEditingSale({
      id: s.enrollmentId || s.id,
      enrollmentId: s.enrollmentId || s.id,
      courseId: s.courseId || '',
      studentCode: s.studentCode,
      studentName: s.name,
      studentMobile: s.phone,
      studentEmail: s.email,
      courseName: s.courseName,
      program: s.program,
      duration: s.duration,
      courseStartDate: s.courseStartDate,
      courseMode: s.courseMode || 'offline',
      salespersonId: s.salespersonId,
      salespersonName: s.assignedMember,
      totalCourseFee: Number(s.amount || 0),
      discount: Number(s.discount || 0),
      paymentMode: s.paymentMode || 'offline',
      dueDate: s.dueDate,
      amount: Math.max(0, Number(s.amount || 0) - Number(s.discount || 0)),
      paidAmount: Number(s.paidAmount || 0),
      saleStatus: s.saleStatus,
      paymentStatus: s.rawPaymentStatus || s.paymentStatus?.toUpperCase(),
      enrollmentDate: s.enrolledAt,
    })
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Students</h1>
          <p className="text-sm text-gray-500 mt-0.5">Students enrolled by your team after payment.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="bg-orange-500 hover:bg-orange-600 text-white" size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Add Student</span>
          </Button>
          <Button variant="outline" size="sm" onClick={fetchStudents}><RefreshCw className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Refresh</span></Button>
          <AnimatedDownloadButton onClick={handleExport} label="Export CSV" size="sm" variant="outline" />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center"><GraduationCap className="w-5 h-5 text-blue-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Total Students</p><p className="text-xl font-bold text-gray-900">{showMiddleDrop || showRefund ? filtered.length : filtered.length}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center"><Users className="w-5 h-5 text-green-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Paid</p><p className="text-xl font-bold text-green-700">{filtered.filter(s => s.paymentStatus === 'paid').length}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-yellow-100 flex items-center justify-center"><Users className="w-5 h-5 text-yellow-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">{showMiddleDrop ? 'Lost' : 'Pending'}</p><p className="text-xl font-bold text-yellow-700">{showMiddleDrop ? filtered.length : filtered.filter(s => s.paymentStatus === 'pending' && !(s as any).middleDrop).length}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center"><Users className="w-5 h-5 text-purple-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Total Revenue</p><p className="text-lg font-bold text-gray-900">{formatCurrency(filtered.reduce((s, st) => s + st.paidAmount, 0))}</p></div>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center"><Users className="w-5 h-5 text-emerald-600" /></div>
          <div><p className="text-[11px] text-gray-500 font-medium uppercase">Projected Revenue</p><p className="text-lg font-bold text-emerald-700">{formatCurrency(showMiddleDrop ? filtered.reduce((s, st) => s + (st.amount - st.discount), 0) : filtered.reduce((s, st) => s + (st.amount - st.discount), 0))}</p></div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input placeholder="Search by name, email, phone, course, college..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5">
          <span className="text-xs font-bold text-gray-500">Month:</span>
          <input
            type="month"
            value={monthFilter}
            onChange={e => setMonthFilter(e.target.value)}
            className="text-sm font-medium text-gray-700 focus:outline-none border-none bg-transparent"
          />
          {monthFilter && (
            <button onClick={() => setMonthFilter('')} className="text-gray-400 hover:text-gray-600 text-sm font-bold">×</button>
          )}
        </div>
        <div className="flex gap-2">
          {['all','paid','pending'].map(s => (
            <Badge key={s} variant={!showMiddleDrop && !showRefund && statusFilter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => { setStatusFilter(s); setShowMiddleDrop(false); setShowRefund(false) }}>{s}</Badge>
          ))}
          <Badge
            variant={showMiddleDrop ? 'default' : 'outline'}
            className={`cursor-pointer ${showMiddleDrop ? 'bg-red-500 text-white border-red-500' : 'text-red-500 border-red-300'}`}
            onClick={() => { setShowMiddleDrop(v => !v); setShowRefund(false); setStatusFilter('all') }}
          >
            Middle Drop
          </Badge>
          <Badge
            variant={showRefund ? 'default' : 'outline'}
            className={`cursor-pointer ${showRefund ? 'bg-purple-500 text-white border-purple-500' : 'text-purple-500 border-purple-300'}`}
            onClick={() => { setShowRefund(v => !v); setShowMiddleDrop(false); setStatusFilter('all') }}
          >
            Refund
          </Badge>
        </div>
      </div>

      {/* Table */}
      <Card className="border border-gray-200 bg-white">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><AdyapanLoader message="Loading students" size="sm" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px]">
                <thead className="bg-gray-50">
                  <tr>
                    {[
                      'ID', 'Name', 'Email', 'Phone', 'Course', 'Duration', 'Program', 'Place', 'College', 'Assigned To', 'Reg. Date', 'Payment', 'Amount', 'Paid', 'Pending',
                      ...(canEditStudents ? ['Action'] : []),
                    ].map(h => (
                      <th key={h} className={`py-3 px-3 text-[10px] font-semibold text-gray-500 uppercase whitespace-nowrap ${h === 'Action' ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {paginated.map(s => {
                    const wfStatus = getSaleWorkflowStatus({
                      saleStatus: s.saleStatus,
                      paymentStatus: s.rawPaymentStatus || s.paymentStatus?.toUpperCase(),
                      paidAmount: s.paidAmount,
                    })
                    return (
                    <tr key={s.id} className="hover:bg-gray-50/50 cursor-pointer" onClick={() => setSelectedStudent(s)}>
                      <td className="py-3 px-3 text-xs font-mono font-bold text-orange-600">
                        {s.studentCode
                          ? s.studentCode
                          : <span className="text-gray-400 font-normal text-[10px]">No Code</span>
                        }
                      </td>
                      <td className="py-3 px-3 text-sm font-medium text-gray-900">{s.name}</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.email}</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.phone}</td>
                      <td className="py-3 px-3 text-xs text-gray-700 font-medium">{s.courseName}</td>
                      <td className="py-3 px-3 text-xs text-gray-500">{s.duration} days</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.program || '—'}</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.place || '—'}</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.collegeName || '—'}</td>
                      <td className="py-3 px-3 text-xs text-gray-600">{s.assignedMember}</td>
                      <td className="py-3 px-3 text-xs text-gray-500 whitespace-nowrap">
                        {s.enrolledAt ? new Date(s.enrolledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </td>
                      <td className="py-3 px-3">
                        <Badge className={`text-[10px] border-0 ${
                          (s as any).refund ? 'bg-emerald-50 text-emerald-700' :
                          (s as any).middleDrop ? 'bg-red-50 text-red-700' :
                          wfStatus === 'VERIFIED' ? 'bg-emerald-50 text-emerald-700' :
                          wfStatus === 'COMPLETED' ? 'bg-blue-50 text-blue-700' :
                          wfStatus === 'PARTIAL' ? 'bg-indigo-50 text-indigo-700' :
                          'bg-yellow-50 text-yellow-700'
                        }`}>
                          {(s as any).refund ? 'refunded & paid' : (s as any).middleDrop ? 'middle drop' : getSaleWorkflowLabel(wfStatus)}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 text-sm font-semibold text-gray-900">{formatCurrency(s.amount - s.discount)}</td>
                      <td className="py-3 px-3 text-sm font-semibold text-emerald-600">{formatCurrency(s.paidAmount)}</td>
                      <td className="py-3 px-3 text-sm font-semibold text-red-500">
                        {(s as any).refund
                          ? <span className="text-purple-600 text-xs">−{formatCurrency((s as any).refundAmount || 0)} <span className="text-gray-400">refunded</span></span>
                          : (s as any).middleDrop ? <span className="text-gray-400 text-xs">—</span> : formatCurrency(Math.max(s.amount - s.paidAmount - s.discount, 0))}
                      </td>
                      {canEditStudents && (
                        <td className="py-3 px-3 text-right" onClick={e => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => openEditStudent(s)}
                            title="Edit student & payment status"
                            aria-label={`Edit ${s.name}`}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  )})}
                </tbody>
              </table>
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <GraduationCap className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No students found</p>
              <p className="text-xs mt-1">Students will appear here after payment links are completed.</p>
            </div>
          )}
          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
              <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
              <div className="flex gap-1">
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
                <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {pageCount}</span>
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= pageCount} onClick={() => setPage(p => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedStudent(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-6 text-white">
              <button onClick={() => setSelectedStudent(null)} className="absolute top-4 right-4 text-white/70 hover:text-white text-xl">×</button>
              <div className="w-14 h-14 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                <GraduationCap className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-xl font-bold">{selectedStudent.name}</h2>
              <p className="text-blue-200 text-sm mt-0.5">{selectedStudent.courseName}</p>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Mail className="w-4 h-4 text-gray-400" />{selectedStudent.email || '—'}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Phone className="w-4 h-4 text-gray-400" />{selectedStudent.phone || '—'}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <MapPin className="w-4 h-4 text-gray-400" />{selectedStudent.place || '—'}
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <Building className="w-4 h-4 text-gray-400" />{selectedStudent.collegeName || '—'}
                </div>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm"><span className="text-gray-500">Course</span><span className="font-medium text-gray-900">{selectedStudent.courseName}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Duration</span><span className="font-medium text-gray-900">{selectedStudent.duration} days</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Program</span><span className="font-medium text-gray-900">{selectedStudent.program || '—'}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Assigned To</span><span className="font-medium text-gray-900">{selectedStudent.assignedMember}</span></div>
                <div className="flex justify-between text-sm"><span className="text-gray-500">Enrolled On</span><span className="font-medium text-gray-900">{new Date(selectedStudent.enrolledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Amount</p>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(selectedStudent.amount)}</p>
                </div>
                <Badge className={`text-xs ${selectedStudent.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-700' : selectedStudent.paymentStatus === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'}`}>
                  {getSaleWorkflowLabel(getSaleWorkflowStatus({
                    saleStatus: selectedStudent.saleStatus,
                    paymentStatus: selectedStudent.rawPaymentStatus || selectedStudent.paymentStatus?.toUpperCase(),
                    paidAmount: selectedStudent.paidAmount,
                  }))}
                </Badge>
              </div>
              {canEditStudents && (
                <Button
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                  onClick={() => {
                    const target = selectedStudent
                    setSelectedStudent(null)
                    openEditStudent(target)
                  }}
                >
                  <Pencil className="w-4 h-4 mr-2" />
                  Edit Student / Payment Status
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setAddOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-gray-900">Add Student Manually</h2>
                <button onClick={() => setAddOpen(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Name *</label><Input value={addForm.name} onChange={e => setAddForm({...addForm, name: e.target.value.replace(/[^a-zA-Z\s.]/g, '')})} placeholder="Student name" /></div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Email *</label><Input type="email" value={addForm.email} onChange={e => setAddForm({...addForm, email: e.target.value.replace(/\s/g, '')})} placeholder="Email" /></div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Phone *</label><Input value={addForm.phone} onChange={e => setAddForm({...addForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10)})} placeholder="10 digit phone number" inputMode="numeric" maxLength={10} /></div>
                <div className="sm:col-span-2"><label className="text-xs font-medium text-gray-600 mb-1 block">Course *</label>
                  {courseOtherMode ? (
                    <div className="flex gap-1.5">
                      <Input
                        value={addForm.courseName}
                        onChange={e => setAddForm({...addForm, courseName: e.target.value.replace(/[^a-zA-Z\s&/.-]/g, '')})}
                        placeholder="Type course name"
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => { setCourseOtherMode(false); setAddForm({...addForm, courseName: '', amount: '', pendingAmount: ''}) }}
                        className="shrink-0 px-2 text-xs text-gray-400 hover:text-gray-600 border border-gray-200 rounded-lg"
                        title="Back to list"
                      >✕</button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      <select
                        value={addForm.courseName}
                        onChange={e => {
                          const selected = courses.find(c => c.name === e.target.value)
                          setAddForm({...addForm, courseName: e.target.value, amount: selected ? String(selected.price) : '', pendingAmount: selected ? String(selected.price) : ''})
                        }}
                        className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100"
                      >
                        <option value="">Select course</option>
                        {courses.map(c => <option key={c.id} value={c.name}>{c.name} - {c.category}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => { setCourseOtherMode(true); setAddForm({...addForm, courseName: '', amount: '', pendingAmount: ''}) }}
                        className="self-start px-3 py-1.5 text-xs font-semibold text-orange-600 border border-orange-200 bg-orange-50 hover:bg-orange-100 rounded-lg"
                      >Other</button>
                    </div>
                  )}
                </div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Duration (days) *</label><Input value={addForm.duration} onChange={e => setAddForm({...addForm, duration: e.target.value.replace(/\D/g, '')})} placeholder="e.g. 90" inputMode="numeric" /></div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Program *</label><Input value={addForm.program} onChange={e => setAddForm({...addForm, program: e.target.value.replace(/[^a-zA-Z\s&/.-]/g, '')})} placeholder="Program enrolled in" /></div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Enrollment Date</label>
                  <Input
                    type="date"
                    value={addForm.enrollmentDate}
                    onChange={e => setAddForm({...addForm, enrollmentDate: e.target.value})}
                    max={new Date().toISOString().slice(0, 10)}
                  />
                </div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Batch (Month & Year) *</label>
                  <input type="month" value={addForm.batch} onChange={e => setAddForm({...addForm, batch: e.target.value})}
                    className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100" />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">POC (Point of Contact)</label>
                  <select
                    value={addForm.salespersonId}
                    onChange={e => setAddForm({...addForm, salespersonId: e.target.value})}
                    className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 focus:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-100"
                  >
                    <option value="">Me (Team Leader)</option>
                    {teamMembers.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Course Mode *</label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setAddForm({...addForm, paymentMode: 'online'})}
                      className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${addForm.paymentMode === 'online' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
                      Online
                    </button>
                    <button type="button" onClick={() => setAddForm({...addForm, paymentMode: 'offline'})}
                      className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${addForm.paymentMode === 'offline' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
                      Offline
                    </button>
                    <button type="button" onClick={() => setAddForm({...addForm, paymentMode: 'job_assistance'})}
                      className={`flex-1 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${addForm.paymentMode === 'job_assistance' ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
                      Job Assistance
                    </button>
                  </div>
                </div>
                <div><label className="text-xs font-medium text-gray-600 mb-1 block">Total Course Fee (₹) *</label><Input value={addForm.amount} onChange={e => setAddForm({...addForm, amount: e.target.value.replace(/\D/g, '')})} placeholder="e.g. 15000" inputMode="numeric" className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" /></div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Paid Now (₹) <span className="text-gray-400 font-normal">— leave blank if full amount</span></label>
                  <Input value={addForm.pendingAmount} onChange={e => setAddForm({...addForm, pendingAmount: e.target.value.replace(/\D/g, '')})} placeholder="e.g. 2000 (reg. fee)" inputMode="numeric" className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 mb-1 block">Discount (₹) <span className="text-gray-400 font-normal">— optional, for invoice only</span></label>
                  <Input value={addForm.discount} onChange={e => setAddForm({...addForm, discount: e.target.value.replace(/\D/g, '')})} placeholder="e.g. 500" inputMode="numeric" className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <Button variant="outline" className="flex-1" onClick={() => { setAddOpen(false); setCourseOtherMode(false) }}>Cancel</Button>
                <Button className="flex-1 bg-orange-500 hover:bg-orange-600 text-white" onClick={handleManualAdd} disabled={addSubmitting}>
                  {addSubmitting ? <RefreshCw className="w-4 h-4 animate-spin mr-1" /> : <Plus className="w-4 h-4 mr-1" />}
                  Add Student
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AddSaleModal
        open={Boolean(editingSale)}
        initialSale={editingSale}
        onClose={() => setEditingSale(null)}
        onSuccess={() => { void fetchStudents() }}
      />

      <ToastContainer toasts={toasts} onClose={removeToast} />
    </div>
  )
}
