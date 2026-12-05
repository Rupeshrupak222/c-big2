"use client"

import React, { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Modal } from '@/components/ui/modal'
import { ToastContainer, useToast } from '@/components/ui/toast'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { 
  Search, Filter, Plus, MoreHorizontal,
  Eye, Edit, MessageSquare, Phone, Mail, Calendar,
  Users, TrendingUp, X
} from 'lucide-react'
import { AnimatedDownloadButton } from '@/components/ui/animated-download-button'
import { formatCurrency, formatDate, getInitials } from '@/lib/utils'
import type { Student } from '@/types'

const statusColors = { active: 'success', inactive: 'secondary', pending: 'warning' } as const

const emptyStudent = { name: '', email: '', phone: '', status: 'active' as 'active' | 'inactive' | 'pending' }

import { getAuthRole, authFetch } from '@/lib/auth'
import { TLStudents } from '@/components/tl'
import { AddSaleModal } from '@/components/employee-dashboard/add-sale-modal'
import { getSaleWorkflowLabel, getSaleWorkflowStatus, type SaleDeletionRecord } from '@/lib/sales-api'

export default function StudentsPage() {
  const role = getAuthRole()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [students, setStudents] = useState<Student[]>([])
  const [middleDropEnrollments, setMiddleDropEnrollments] = useState<any[]>([])
  const [refundEnrollments, setRefundEnrollments] = useState<any[]>([])
  const [showMiddleDrop, setShowMiddleDrop] = useState(false)
  const [showRefund, setShowRefund] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [viewOpen, setViewOpen] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)
  const [enrollmentsByStudent, setEnrollmentsByStudent] = useState<Record<string, any[]>>({})
  const [editingSale, setEditingSale] = useState<SaleDeletionRecord | null>(null)
  const [pickerStudent, setPickerStudent] = useState<{ name: string; enrollments: any[] } | null>(null)
  const [form, setForm] = useState(emptyStudent)
  const { toasts, addToast, removeToast } = useToast()

  const fetchStudents = useCallback(async () => {
    // Only admins fetch all enrollments; team leads and members use their own components/endpoints
    if (role === 'teamlead' || role === 'teammember') return
    try {
      const res = await authFetch('/admin/enrollments')
      const data = await res.json()
      if (data.success && data.enrollments) {
        const studentMap = new Map<string, Student>()
        const enrollMap: Record<string, any[]> = {}
        const middleDropStudents: any[] = []
        const refundStudents: any[] = []
        for (const e of data.enrollments) {
          const sid = e.studentId
          if (!enrollMap[sid]) enrollMap[sid] = []
          enrollMap[sid].push(e)
          if (e.middleDrop) middleDropStudents.push(e)
          if (e.refund) refundStudents.push(e)
          if (!studentMap.has(sid)) {
            studentMap.set(sid, {
              id: sid,
              name: e.studentName || 'Unknown',
              email: e.studentEmail || '',
              phone: e.studentMobile || '',
              place: e.studentPlace || '',
              collegeName: e.studentCollegeName || '',
              program: e.studentProgram || '',
              coursesEnrolled: [],
              totalPaid: 0,
              pendingAmount: 0,
              status: e.paymentStatus === 'PENDING' ? 'pending' : 'active',
              joinedAt: new Date(e.enrollmentDate || e.createdAt || Date.now()),
              lastActivity: new Date(e.createdAt || Date.now()),
              teamLeaderName: e.teamLeaderName || '',
              salespersonName: e.salespersonName || '',
              teamName: e.teamName || '',
            })
          }
          const s = studentMap.get(sid)!
          if (e.courseName) s.coursesEnrolled.push(e.courseName)
          s.totalPaid += Number(e.paidAmount || 0)
          s.pendingAmount += Number(e.pendingAmount || 0)
          if (e.paymentStatus === 'PENDING' && s.pendingAmount > 0 && s.totalPaid === 0) {
            s.status = 'pending'
          } else {
            s.status = 'active'
          }
        }
        setEnrollmentsByStudent(enrollMap)
        setStudents(Array.from(studentMap.values()))
        setMiddleDropEnrollments(middleDropStudents)
        setRefundEnrollments(refundStudents)
      }
    } catch (err) { console.error('Failed to load students:', err) }
  }, [role])

  useEffect(() => {
    void fetchStudents()
  }, [fetchStudents])

  if (role === 'teamlead') return <TLStudents />
  if (role === 'teammember') return <TLStudents fetchEndpoint="/sales/my-students" addEndpoint="/sales/students/manual" />

  const filtered = students.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.email.toLowerCase().includes(searchQuery.toLowerCase())
    const matchStatus = statusFilter === 'all' || s.status === statusFilter
    return matchSearch && matchStatus
  })

  // Pagination
  const [studentsPage, setStudentsPage] = useState(1)
  const STUDENTS_PER_PAGE = 25
  const studentsPageCount = Math.ceil(filtered.length / STUDENTS_PER_PAGE)
  const paginatedStudents = filtered.slice((studentsPage - 1) * STUDENTS_PER_PAGE, studentsPage * STUDENTS_PER_PAGE)

  // Reset page on filter change
  useEffect(() => { setStudentsPage(1) }, [searchQuery, statusFilter])

  const stats = [
    { title: 'Total Students', value: students.length.toString(), change: '0%', icon: Users, color: 'from-blue-500 to-indigo-600' },
    { title: 'Active Students', value: students.filter(s => s.status === 'active').length.toString(), change: '0%', icon: TrendingUp, color: 'from-green-500 to-teal-600' },
    { title: 'Total Revenue', value: formatCurrency(students.reduce((s, st) => s + st.totalPaid, 0)), change: '0%', icon: TrendingUp, color: 'from-purple-500 to-pink-600' },
    { title: 'Pending Payments', value: formatCurrency(students.reduce((s, st) => s + st.pendingAmount, 0)), change: '0%', icon: Calendar, color: 'from-orange-500 to-red-600' },
  ]

  // Middle Drop computed stats
  const mdTotalPaid = middleDropEnrollments.reduce((s, e) => s + Number(e.paidAmount || 0), 0)
  const mdProjected = middleDropEnrollments.reduce((s, e) => s + Number(e.totalCourseFee || 0), 0)

  // Refund computed stats
  const rfTotalPaid = refundEnrollments.reduce((s, e) => s + Number(e.paidAmount || 0), 0)
  const rfTotalFee = refundEnrollments.reduce((s, e) => s + Number(e.totalCourseFee || 0), 0)

  function handleAdd() {
    if (!form.name || !form.email) { addToast({ title: 'Missing fields', description: 'Name and email are required.', type: 'error' }); return }
    const newStudent: Student = {
      id: `STU${Date.now()}`, name: form.name, email: form.email, phone: form.phone,
      coursesEnrolled: [], totalPaid: 0, pendingAmount: 0, status: form.status,
      joinedAt: new Date(), lastActivity: new Date()
    }
    setStudents(prev => [newStudent, ...prev])
    setAddOpen(false)
    setForm(emptyStudent)
    addToast({ title: 'Student Added', description: `${form.name} has been added.`, type: 'success' })
  }

  function toSaleDeletionRecord(e: any): SaleDeletionRecord {
    return {
      id: e.id,
      enrollmentId: e.id,
      courseId: e.courseId || '',
      studentCode: e.studentCode || null,
      studentName: e.studentName || '',
      studentMobile: e.studentMobile || '',
      studentEmail: e.studentEmail || '',
      courseName: e.courseName || '',
      program: e.courseCategory || e.studentProgram || '',
      duration: e.courseDurationDays,
      courseStartDate: e.courseStartDate,
      courseMode: e.courseMode || 'offline',
      salespersonId: e.salespersonId,
      salespersonName: e.salespersonName,
      totalCourseFee: Number(e.totalCourseFee || 0),
      discount: Number(e.discount || 0),
      paymentMode: e.paymentMode || 'offline',
      dueDate: e.dueDate || null,
      amount: Math.max(0, Number(e.totalCourseFee || 0) - Number(e.discount || 0)),
      paidAmount: Number(e.paidAmount || 0),
      saleStatus: e.saleStatus,
      paymentStatus: e.paymentStatus,
      enrollmentDate: e.enrollmentDate || e.createdAt,
      createdAt: e.createdAt,
    }
  }

  function handleEdit(s: Student) {
    const linked = enrollmentsByStudent[s.id] || []
    if (linked.length === 1) {
      setEditingSale(toSaleDeletionRecord(linked[0]))
      return
    }
    if (linked.length > 1) {
      setPickerStudent({ name: s.name, enrollments: linked })
      return
    }
    setSelectedStudent(s)
    setForm({ name: s.name, email: s.email, phone: s.phone, status: s.status })
    setEditOpen(true)
  }
  
  function handleSaveEdit() {
    if (!selectedStudent) return
    setStudents(prev => prev.map(s => s.id === selectedStudent.id ? { ...s, ...form } : s))
    setEditOpen(false)
    addToast({ title: 'Student Updated', description: `${form.name}'s details have been saved.`, type: 'success' })
  }

  function handleView(s: Student) { setSelectedStudent(s); setViewOpen(true) }

  function handleDelete(s: Student) {
    setStudents(prev => prev.filter(x => x.id !== s.id))
    addToast({ title: 'Student Removed', description: `${s.name} has been removed.`, type: 'info' })
  }

  function handleExport() {
    const rows = [['ID','Name','Email','Phone','Status','Total Paid','Pending']]
    students.forEach(s => rows.push([s.id, s.name, s.email, s.phone, s.status, s.totalPaid.toString(), s.pendingAmount.toString()]))
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'students.csv'; a.click()
    URL.revokeObjectURL(url)
    addToast({ title: 'Export Complete', description: 'students.csv downloaded.', type: 'success' })
  }

  function handleCall(s: Student) { window.open(`tel:${s.phone}`); addToast({ title: 'Calling...', description: s.phone, type: 'info' }) }
  function handleEmail(s: Student) { window.open(`mailto:${s.email}`); addToast({ title: 'Opening email...', description: s.email, type: 'info' }) }
  function handleMessage(s: Student) { addToast({ title: 'Message Sent', description: `Message sent to ${s.name}.`, type: 'success' }) }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-h-screen">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">Students</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage and track all student enrollments and payments.</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <AnimatedDownloadButton onClick={handleExport} label="Export" size="sm" variant="outline" />
          <Button size="sm" className="bg-orange-500 hover:bg-orange-600 text-white" onClick={() => { setForm(emptyStudent); setAddOpen(true) }}><Plus className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Add Student</span></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.title} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
            <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition-shadow">
              <CardContent className="p-4 sm:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-lg sm:text-2xl font-bold text-gray-900 mt-1 sm:mt-2">{stat.value}</p>
                    <Badge variant="success" className="mt-1 sm:mt-2 text-xs">{stat.change} from last month</Badge>
                  </div>
                  <div className={`p-2 sm:p-3 rounded-xl bg-gradient-to-br ${stat.color} shadow-lg`}><stat.icon className="h-4 w-4 sm:h-6 sm:w-6 text-white" /></div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Middle Drop Card */}
      {middleDropEnrollments.length > 0 && (
        <Card
          className={`border-2 cursor-pointer transition-all ${showMiddleDrop ? 'border-red-400 bg-red-50' : 'border-red-200 bg-white hover:border-red-300'}`}
          onClick={() => { setShowMiddleDrop(v => !v); setShowRefund(false) }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                  <X className="w-4 h-4 text-red-500" />
                </div>
                <div>
                  <p className="text-sm font-bold text-red-700">Middle Drop Students</p>
                  <p className="text-xs text-red-500">{middleDropEnrollments.length} students dropped mid-course</p>
                </div>
              </div>
              <Badge className={`text-xs ${showMiddleDrop ? 'bg-red-500 text-white' : 'bg-red-100 text-red-700'}`}>
                {showMiddleDrop ? 'Viewing' : 'Click to view'}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white rounded-lg p-2 border border-red-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">Total Collected</p>
                <p className="text-sm font-bold text-emerald-600">{formatCurrency(mdTotalPaid)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-red-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">Projected Revenue</p>
                <p className="text-sm font-bold text-gray-700">{formatCurrency(mdProjected)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-red-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">POC Count</p>
                <p className="text-sm font-bold text-gray-700">{new Set(middleDropEnrollments.map((e: any) => e.salespersonName).filter(Boolean)).size}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-red-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">Teams Affected</p>
                <p className="text-sm font-bold text-gray-700">{new Set(middleDropEnrollments.map((e: any) => e.teamName).filter(Boolean)).size}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Refund Card */}
      {refundEnrollments.length > 0 && (
        <Card
          className={`border-2 cursor-pointer transition-all ${showRefund ? 'border-purple-400 bg-purple-50' : 'border-purple-200 bg-white hover:border-purple-300'}`}
          onClick={() => { setShowRefund(v => !v); setShowMiddleDrop(false) }}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-purple-500" />
                </div>
                <div>
                  <p className="text-sm font-bold text-purple-700">Refund Students</p>
                  <p className="text-xs text-purple-500">{refundEnrollments.length} students refunded</p>
                </div>
              </div>
              <Badge className={`text-xs ${showRefund ? 'bg-purple-500 text-white' : 'bg-purple-100 text-purple-700'}`}>
                {showRefund ? 'Viewing' : 'Click to view'}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-white rounded-lg p-2 border border-purple-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">Amount Paid</p>
                <p className="text-sm font-bold text-emerald-600">{formatCurrency(rfTotalPaid)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-purple-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">Original Fee</p>
                <p className="text-sm font-bold text-gray-700">{formatCurrency(rfTotalFee)}</p>
              </div>
              <div className="bg-white rounded-lg p-2 border border-purple-100">
                <p className="text-[10px] text-gray-500 uppercase font-semibold">POC Count</p>
                <p className="text-sm font-bold text-gray-700">{new Set(refundEnrollments.map((e: any) => e.salespersonName).filter(Boolean)).size}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
        <CardHeader className="border-b border-gray-200">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-semibold flex items-center space-x-2">
              <span>All Students</span><Badge variant="outline" className="ml-2">{filtered.length}</Badge>
            </CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input placeholder="Search students..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" />
            </div>
            <div className="flex flex-wrap gap-2">
              {['all', 'active', 'inactive', 'pending'].map(s => (
                <Badge key={s} variant={!showMiddleDrop && !showRefund && statusFilter === s ? 'default' : 'outline'} className="cursor-pointer capitalize" onClick={() => { setStatusFilter(s); setShowMiddleDrop(false); setShowRefund(false) }}>{s}</Badge>
              ))}
              {middleDropEnrollments.length > 0 && (
                <Badge
                  variant={showMiddleDrop ? 'default' : 'outline'}
                  className={`cursor-pointer ${showMiddleDrop ? 'bg-red-500 text-white border-red-500' : 'text-red-500 border-red-300'}`}
                  onClick={() => { setShowMiddleDrop(v => !v); setShowRefund(false) }}
                >
                  Middle Drop ({middleDropEnrollments.length})
                </Badge>
              )}
              {refundEnrollments.length > 0 && (
                <Badge
                  variant={showRefund ? 'default' : 'outline'}
                  className={`cursor-pointer ${showRefund ? 'bg-purple-500 text-white border-purple-500' : 'text-purple-500 border-purple-300'}`}
                  onClick={() => { setShowRefund(v => !v); setShowMiddleDrop(false) }}
                >
                  Refund ({refundEnrollments.length})
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  {['Student','Contact','Course / Program','Team Leader','Payment Status','Actions'].map(h => (
                    <th key={h} className={`py-3 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider ${h === 'Actions' ? 'text-right' : 'text-left'}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {showRefund ? refundEnrollments.map((e: any, i: number) => (
                  <motion.tr key={e.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="hover:bg-purple-50/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-700 font-bold text-sm">{getInitials(e.studentName || '')}</div>
                        <div>
                          <p className="font-semibold text-gray-900">{e.studentName}</p>
                          <Badge className="bg-purple-100 text-purple-700 text-[10px] border-0 mt-0.5">Refund</Badge>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-sm"><Mail className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{e.studentEmail}</span></div>
                        <div className="flex items-center space-x-2 text-sm"><Phone className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{e.studentMobile}</span></div>
                      </div>
                    </td>
                    <td className="py-4 px-6"><p className="text-sm font-medium text-gray-900">{e.courseName}</p></td>
                    <td className="py-4 px-6">
                      <p className="text-sm font-medium text-gray-900">{e.teamLeaderName || '—'}</p>
                      {e.salespersonName && <p className="text-xs text-gray-500">POC: {e.salespersonName}</p>}
                      {e.teamName && <p className="text-xs text-gray-400">Team: {e.teamName}</p>}
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex justify-between"><span className="text-sm text-gray-600">Paid:</span><span className="font-semibold text-emerald-600">{formatCurrency(Number(e.paidAmount || 0))}</span></div>
                        <div className="flex justify-between"><span className="text-sm text-gray-600">Original:</span><span className="font-semibold text-gray-500">{formatCurrency(Number(e.totalCourseFee || 0))}</span></div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setEditingSale(toSaleDeletionRecord(e))} title="Edit enrollment">
                        <Edit className="h-4 w-4 text-gray-500" />
                      </Button>
                    </td>
                  </motion.tr>
                )) : showMiddleDrop ? middleDropEnrollments.map((e: any, i: number) => (
                  <motion.tr key={e.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className="hover:bg-red-50/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-3">
                        <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center text-red-700 font-bold text-sm">{getInitials(e.studentName || '')}</div>
                        <div>
                          <p className="font-semibold text-gray-900">{e.studentName}</p>
                          <Badge className="bg-red-100 text-red-700 text-[10px] border-0 mt-0.5">Middle Drop</Badge>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-sm"><Mail className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{e.studentEmail}</span></div>
                        <div className="flex items-center space-x-2 text-sm"><Phone className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{e.studentMobile}</span></div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-sm font-medium text-gray-900">{e.courseName}</p>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-sm font-medium text-gray-900">{e.teamLeaderName || '—'}</p>
                      {e.salespersonName && <p className="text-xs text-gray-500">POC: {e.salespersonName}</p>}
                      {e.teamName && <p className="text-xs text-gray-400">Team: {e.teamName}</p>}
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex justify-between"><span className="text-sm text-gray-600">Paid:</span><span className="font-semibold text-green-600">{formatCurrency(Number(e.paidAmount || 0))}</span></div>
                        <div className="flex justify-between"><span className="text-sm text-gray-600">Projected:</span><span className="font-semibold text-gray-500">{formatCurrency(Number(e.totalCourseFee || 0))}</span></div>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setEditingSale(toSaleDeletionRecord(e))} title="Edit enrollment">
                        <Edit className="h-4 w-4 text-gray-500" />
                      </Button>
                    </td>
                  </motion.tr>
                )) : paginatedStudents.map((student, i) => (
                  <motion.tr key={student.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-10 w-10"><AvatarImage src={student.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-medium">{getInitials(student.name)}</AvatarFallback></Avatar>
                        <div>
                          <p className="font-semibold text-gray-900">{student.name}</p>
                          {student.collegeName && <p className="text-xs text-gray-400">{student.collegeName}</p>}
                          {student.place && <p className="text-xs text-gray-400">{student.place}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2 text-sm"><Mail className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{student.email}</span></div>
                        <div className="flex items-center space-x-2 text-sm"><Phone className="h-3 w-3 text-gray-400" /><span className="text-gray-600">{student.phone}</span></div>
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-sm font-medium text-gray-900">{Array.isArray(student.coursesEnrolled) ? student.coursesEnrolled.join(', ') : ''}</p>
                      {student.program && <p className="text-xs text-gray-500">{student.program}</p>}
                    </td>
                    <td className="py-4 px-6">
                      <p className="text-sm font-medium text-gray-900">{student.teamLeaderName || '—'}</p>
                      {student.salespersonName && student.salespersonName !== student.teamLeaderName && <p className="text-xs text-gray-500">via {student.salespersonName}</p>}
                      {student.teamName && <p className="text-xs text-gray-400">Team: {student.teamName}</p>}
                    </td>
                      <td className="py-4 px-6">
                        <div className="space-y-1">
                          <div className="flex justify-between gap-3"><span className="text-sm text-gray-600">Paid:</span><span className="font-semibold text-green-600">{formatCurrency(student.totalPaid)}</span></div>
                          {student.pendingAmount > 0 && <div className="flex justify-between gap-3"><span className="text-sm text-gray-600">Pending:</span><span className="font-semibold text-orange-600">{formatCurrency(student.pendingAmount)}</span></div>}
                          {(() => {
                            const primary = enrollmentsByStudent[student.id]?.[0]
                            if (!primary) return null
                            const wf = getSaleWorkflowStatus(primary)
                            const cls = wf === 'VERIFIED' ? 'bg-emerald-100 text-emerald-700' : wf === 'COMPLETED' ? 'bg-blue-100 text-blue-700' : wf === 'PARTIAL' ? 'bg-indigo-100 text-indigo-700' : 'bg-amber-100 text-amber-700'
                            return (
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <Badge className={`text-[10px] border-0 ${cls}`}>{getSaleWorkflowLabel(wf)}</Badge>
                                <span className="text-[11px] text-gray-400">
                                  Reg: {formatDate(primary.enrollmentDate || primary.createdAt)}
                                </span>
                              </div>
                            )
                          })()}
                        </div>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(student)} title="Edit student, registration date & status">
                            <Edit className="h-4 w-4 text-gray-500 hover:text-blue-600" />
                          </Button>
                          <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleView(student)}><Eye className="mr-2 h-4 w-4" />View Profile</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEdit(student)}><Edit className="mr-2 h-4 w-4" />Edit Student</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleMessage(student)}><MessageSquare className="mr-2 h-4 w-4" />Send Message</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleCall(student)}><Phone className="mr-2 h-4 w-4" />Call Student</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleEmail(student)}><Mail className="mr-2 h-4 w-4" />Email Student</DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDelete(student)} className="text-red-600"><X className="mr-2 h-4 w-4" />Remove</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                        </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          {!showMiddleDrop && !showRefund && filtered.length === 0 && <div className="text-center py-12"><Users className="mx-auto h-12 w-12 text-gray-400" /><p className="text-gray-500 mt-4">No students found</p></div>}
          {showMiddleDrop && middleDropEnrollments.length === 0 && <div className="text-center py-12"><X className="mx-auto h-12 w-12 text-gray-400" /><p className="text-gray-500 mt-4">No middle drop students</p></div>}
          {showRefund && refundEnrollments.length === 0 && <div className="text-center py-12"><X className="mx-auto h-12 w-12 text-gray-400" /><p className="text-gray-500 mt-4">No refund students</p></div>}
          {!showMiddleDrop && !showRefund && filtered.length > STUDENTS_PER_PAGE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
              <span>Showing {(studentsPage - 1) * STUDENTS_PER_PAGE + 1} to {Math.min(studentsPage * STUDENTS_PER_PAGE, filtered.length)} of {filtered.length}</span>
              <div className="flex gap-1">
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={studentsPage <= 1} onClick={() => setStudentsPage(p => p - 1)}>Prev</button>
                <span className="px-3 py-1.5 text-gray-700 font-medium">{studentsPage} / {studentsPageCount}</span>
                <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={studentsPage >= studentsPageCount} onClick={() => setStudentsPage(p => p + 1)}>Next</button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New Student">
        <div className="space-y-4">
          {[['Name','name','text','Full name'],['Email','email','email','Email address'],['Phone','phone','tel','Phone number']].map(([label, field, type, placeholder]) => (
            <div key={field}>
              <label className="text-sm font-semibold text-gray-700 block mb-1">{label}</label>
              <Input type={type} placeholder={placeholder as string} value={(form as any)[field]} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))} />
            </div>
          ))}
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1">Status</label>
            <select className="w-full border-2 border-gray-200 rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:border-orange-400" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as any }))}>
              <option value="active">Active</option><option value="inactive">Inactive</option><option value="pending">Pending</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1" onClick={handleAdd}>Add Student</Button>
            <Button variant="outline" className="flex-1" onClick={() => setAddOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Student">
        <div className="space-y-4">
          {[['Name','name','text','Full name'],['Email','email','email','Email address'],['Phone','phone','tel','Phone number']].map(([label, field, type, placeholder]) => (
            <div key={field}>
              <label className="text-sm font-semibold text-gray-700 block mb-1">{label}</label>
              <Input type={type} placeholder={placeholder as string} value={(form as any)[field]} onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))} />
            </div>
          ))}
          <div>
            <label className="text-sm font-semibold text-gray-700 block mb-1">Status</label>
            <select className="w-full border-2 border-gray-200 rounded-xl px-3 py-2 text-sm font-medium focus:outline-none focus:border-orange-400" value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as any }))}>
              <option value="active">Active</option><option value="inactive">Inactive</option><option value="pending">Pending</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button className="flex-1" onClick={handleSaveEdit}>Save Changes</Button>
            <Button variant="outline" className="flex-1" onClick={() => setEditOpen(false)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      <Modal open={viewOpen} onClose={() => setViewOpen(false)} title="Student Profile">
        {selectedStudent && (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20 border-4 border-orange-200"><AvatarImage src={selectedStudent.avatar} /><AvatarFallback className="bg-orange-100 text-orange-700 font-bold text-xl">{getInitials(selectedStudent.name)}</AvatarFallback></Avatar>
              <div>
                <h3 className="text-2xl font-black text-gray-900">{selectedStudent.name}</h3>
                <p className="text-gray-500">{selectedStudent.email}</p>
                <Badge variant={statusColors[selectedStudent.status]} className="mt-1 capitalize">{selectedStudent.status}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[['Phone', selectedStudent.phone],['Joined', formatDate(selectedStudent.joinedAt)],['Total Paid', formatCurrency(selectedStudent.totalPaid)],['Pending', formatCurrency(selectedStudent.pendingAmount)]].map(([k,v]) => (
                <div key={k} className="bg-orange-50 border-2 border-orange-100 rounded-xl p-4">
                  <p className="text-xs font-bold text-orange-600 uppercase">{k}</p>
                  <p className="text-lg font-black text-gray-900 mt-1">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => { handleCall(selectedStudent); setViewOpen(false) }}><Phone className="h-4 w-4 mr-2" />Call</Button>
              <Button variant="outline" className="flex-1" onClick={() => { handleEmail(selectedStudent); setViewOpen(false) }}><Mail className="h-4 w-4 mr-2" />Email</Button>
              <Button variant="outline" className="flex-1" onClick={() => { setViewOpen(false); handleEdit(selectedStudent) }}><Edit className="h-4 w-4 mr-2" />Edit</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(pickerStudent)} onClose={() => setPickerStudent(null)} title={`Select Enrollment — ${pickerStudent?.name || ''}`}>
        <div className="space-y-2.5">
          <p className="text-xs text-gray-500">This student has multiple course enrollments. Select the one you want to edit:</p>
          {(pickerStudent?.enrollments || []).map((e: any) => {
            const wf = getSaleWorkflowStatus(e)
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  setPickerStudent(null)
                  setEditingSale(toSaleDeletionRecord(e))
                }}
                className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-orange-300 hover:bg-orange-50/40 transition-colors flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-gray-900">{e.courseName}</p>
                  <p className="text-xs text-gray-500">
                    Reg: {formatDate(e.enrollmentDate || e.createdAt)} · Paid: {formatCurrency(Number(e.paidAmount || 0))} / {formatCurrency(Math.max(0, Number(e.totalCourseFee || 0) - Number(e.discount || 0)))}
                  </p>
                </div>
                <Badge className="text-[10px] border-0 bg-gray-100 text-gray-700">{getSaleWorkflowLabel(wf)}</Badge>
              </button>
            )
          })}
        </div>
      </Modal>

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
