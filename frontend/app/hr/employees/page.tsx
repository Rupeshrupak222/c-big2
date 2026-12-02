'use client'

import React, { useEffect, useMemo, useRef, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Building2, Calendar, CreditCard, Download, ExternalLink, Eye, FileText, Mail, MapPin, Pencil, Phone, Search, Shield, Trash2, User, UserX } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  HRTd,
  HRTable,
  HRTh,
  formatCurrency,
  formatDate,
  hrInputClass,
  hrInputErrorClass,
  hrTextareaClass,
  initials,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { authFetch } from '@/lib/auth'
import { isLeadGenAccount } from '@/lib/lead-gen'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, EmployeeDocument, TeamOption } from '@/types/hr'
import { toast } from '@/components/ui/toast'
import { extractFieldErrors, sanitizeErrorMessage } from '@/lib/api-error'
import {
  focusFirstInvalidField,
  hasFieldErrors,
  normalizeMobile10,
  validateEmail,
  validateMobile,
  validateNumber,
  validatePassword,
  validateRequired,
} from '@/lib/validation'
import { cn } from '@/lib/utils'

type EmployeesPayload = { success: boolean; employees: Employee[]; teams: TeamOption[] }

const emptyPayload: EmployeesPayload = { success: true, employees: [], teams: [] }
const emptyForm = {
  name: '',
  email: '',
  password: '',
  mobile: '',
  employeeId: '',
  designation: '',
  specialization: '',
  department: '',
  joiningDate: '',
  onboardingDate: '',
  ojtStartDate: '',
  ojtEndDate: '',
  trainingStartDate: '',
  trainingEndDate: '',
  probationPeriod: '',
  dateOfBirth: '',
  gender: '',
  role: 'SALES_MEMBER',
  teamId: '',
  teamName: '',
  employmentType: 'FULL_TIME',
  baseSalary: '0',
  currentAddress: '',
  permanentAddress: '',
  address: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  panNumber: '',
  uanNumber: '',
  notes: '',
  isActive: true,
  exitDate: '',
  exitReason: '',
}

function EmployeesPageInner() {
  const searchParams = useSearchParams()
  const birthdayFilter = searchParams.get('filter') === 'birthday'
  const newThisMonthFilter = searchParams.get('filter') === 'new-this-month'

  const { data, loading, error, reload } = useHrData('/employees', emptyPayload)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('ACTIVE')
  const [open, setOpen] = useState(false)
  const [viewing, setViewing] = useState<Employee | null>(null)
  const [viewingDocs, setViewingDocs] = useState<EmployeeDocument[]>([])
  const [viewingDocsLoading, setViewingDocsLoading] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement>(null)

  // Month filter for "new this month" — defaults to current month
  const now = new Date()
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey)

  // Generate last 12 months for dropdown
  const monthOptions = useMemo(() => {
    const options = []
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
      options.push({ key, label })
    }
    return options
  }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const now = new Date()
    const weekAhead = new Date(now.getTime() + 7 * 86400000)

    return data.employees
      .filter(employee => {
        // Never show admin/super-admin system accounts in the employee list
        if (employee.role === 'ADMIN' || employee.role === 'SUPER_ADMIN') return false

        const matchesQuery = !needle || [
          employee.name,
          employee.email,
          employee.employeeId || '',
          employee.department,
          employee.designation || '',
          employee.teamName,
        ].some(value => value.toLowerCase().includes(needle))
        const matchesStatus = status === 'ALL' || (status === 'ACTIVE' ? employee.isActive : !employee.isActive)

        // Birthday filter: upcoming in next 7 days
        if (birthdayFilter && employee.dateOfBirth) {
          const dob = new Date(employee.dateOfBirth)
          let next = new Date(now.getFullYear(), dob.getMonth(), dob.getDate())
          if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
            next = new Date(now.getFullYear() + 1, dob.getMonth(), dob.getDate())
          }
          if (next > weekAhead) return false
        } else if (birthdayFilter) {
          return false
        }

        // New this month filter: joined in selected month
        if (newThisMonthFilter) {
          const joinDate = employee.joiningDate ? new Date(employee.joiningDate) : (employee.createdAt ? new Date(employee.createdAt) : null)
          if (!joinDate) return false
          const [year, month] = selectedMonth.split('-').map(Number)
          const monthStart = new Date(year, month - 1, 1)
          const monthEnd = new Date(year, month, 1)
          if (joinDate < monthStart || joinDate >= monthEnd) return false
        }

        return matchesQuery && matchesStatus
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  }, [data.employees, query, status, birthdayFilter, newThisMonthFilter, selectedMonth])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  useEffect(() => { setPage(1) }, [query, status, birthdayFilter, newThisMonthFilter, selectedMonth])

  const paginatedFiltered = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function update(name: string, value: string | boolean) {
    setForm(current => ({ ...current, [name]: value }))
    setFieldErrors(prev => (prev[name] ? { ...prev, [name]: '' } : prev))
    setFormError('')
  }

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setFieldErrors({})
    setOpen(true)
  }

  const [pdfDownloading, setPdfDownloading] = useState(false)
  const [profilePdfLoading, setProfilePdfLoading] = useState(false)

  // ── Full employee profile PDF (modern, branded, with documents) ──
  async function downloadProfilePDF(employee: Employee) {
    setProfilePdfLoading(true)
    try {
      const res = await authFetch(`/hr/employees/${employee.id}/profile-pdf`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || 'Failed to generate profile PDF')
      }
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const safe = (employee.name || 'employee').replace(/[^a-zA-Z0-9]+/g, '_')
      a.download = `employee_${safe}_${employee.employeeId || employee.id.slice(-6)}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(sanitizeErrorMessage(err, 'Failed to download profile PDF.'), 'Download Failed')
    } finally {
      setProfilePdfLoading(false)
    }
  }

  // ── PDF Download: sends current filter params to the backend which generates the PDF ──
  async function downloadFilteredPDF() {
    setPdfDownloading(true)
    try {
      const params = new URLSearchParams()
      if (newThisMonthFilter) params.set('month', selectedMonth)
      if (status !== 'ALL') params.set('status', status)
      if (query.trim()) params.set('search', query.trim())
      const monthLabel = newThisMonthFilter
        ? new Date(selectedMonth + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
        : 'All'
      params.set('title', newThisMonthFilter
        ? `Employee Report – Employees Joined ${monthLabel}`
        : 'Employee Report – All Employees'
      )

      const res = await authFetch(`/hr/employees/list-pdf?${params.toString()}`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        toast.error(sanitizeErrorMessage(body.message, 'Failed to generate PDF.'), 'Download Failed')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `employees_${selectedMonth || 'all'}_${new Date().toISOString().slice(0, 10)}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(sanitizeErrorMessage(err, 'PDF download failed.'), 'Download Failed')
    } finally {
      setPdfDownloading(false)
    }
  }

  function openEdit(employee: Employee) {
    setEditing(employee)
    // Parse combined address into current/permanent if it contains the separator
    let currentAddress = ''
    let permanentAddress = ''
    if (employee.address) {
      const parts = employee.address.split(' | ')
      if (parts.length === 2) {
        permanentAddress = parts[0].replace(/^Permanent:\s*/, '')
        currentAddress = parts[1].replace(/^Current:\s*/, '')
      } else {
        currentAddress = employee.address
        permanentAddress = employee.address
      }
    }
    setForm({
      name: employee.name,
      email: employee.email,
      password: '',
      mobile: employee.mobile,
      employeeId: employee.employeeId || '',
      designation: employee.designation || '',
      specialization: employee.specialization || '',
      department: employee.department,
      joiningDate: employee.joiningDate?.slice(0, 10) || '',
      onboardingDate: employee.onboardingDate?.slice(0, 10) || '',
      ojtStartDate: employee.ojtStartDate?.slice(0, 10) || '',
      ojtEndDate: employee.ojtEndDate?.slice(0, 10) || '',
      trainingStartDate: employee.trainingStartDate?.slice(0, 10) || '',
      trainingEndDate: employee.trainingEndDate?.slice(0, 10) || '',
      probationPeriod: employee.probationPeriod || '',
      dateOfBirth: employee.dateOfBirth?.slice(0, 10) || '',
      gender: employee.gender,
      role: (employee.role === 'SALES_MEMBER' && isLeadGenAccount(employee))
        ? 'LEAD_GEN_EMPLOYEE'
        : (employee.role === 'TEAM_LEADER' && isLeadGenAccount(employee))
          ? 'LEAD_GEN_TEAM_LEADER'
          : employee.role,
      teamId: employee.teamId || '',
      teamName: employee.teamName,
      employmentType: employee.employmentType,
      baseSalary: String(employee.baseSalary),
      currentAddress,
      permanentAddress,
      address: employee.address,
      emergencyContactName: employee.emergencyContactName,
      emergencyContactPhone: employee.emergencyContactPhone,
      bankName: employee.bankName,
      bankAccountNumber: employee.bankAccountNumber,
      bankIfsc: employee.bankIfsc,
      panNumber: employee.panNumber,
      uanNumber: employee.uanNumber,
      notes: employee.notes,
      isActive: employee.isActive,
      exitDate: employee.exitDate?.slice(0, 10) || '',
      exitReason: employee.exitReason || '',
    })
    setFormError('')
    setFieldErrors({})
    setOpen(true)
  }

  function validateForm(): Record<string, string> {
    const errors: Record<string, string> = {}
    const nameErr = validateRequired(form.name, 'Full name')
    if (nameErr) errors.name = nameErr

    const emailErr = validateEmail(form.email)
    if (emailErr) errors.email = emailErr

    if (!editing) {
      const passErr = validatePassword(form.password, { minLength: 8 })
      if (passErr) errors.password = passErr
    }

    const mobileErr = validateMobile(form.mobile, { label: 'Mobile number' })
    if (mobileErr) errors.mobile = mobileErr

    const deptErr = validateRequired(form.department, 'Department')
    if (deptErr) errors.department = deptErr

    if (!editing && (form.role === 'TEAM_LEADER' || form.role === 'LEAD_GEN_TEAM_LEADER')) {
      const teamErr = validateRequired(form.teamName, 'Team name')
      if (teamErr) errors.teamName = teamErr
    }

    const salaryErr = validateNumber(form.baseSalary, { label: 'Base salary', min: 0 })
    if (salaryErr) errors.baseSalary = salaryErr

    return errors
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setFormError('')

    const clientErrors = validateForm()
    if (hasFieldErrors(clientErrors)) {
      setFieldErrors(clientErrors)
      focusFirstInvalidField(clientErrors, formRef.current)
      toast.warning('Please check the highlighted fields before submitting.', 'Validation Required')
      return
    }

    setFieldErrors({})
    setSaving(true)
    try {
      const payload = { ...form, mobile: normalizeMobile10(form.mobile) }
      await hrApi(editing ? `/employees/${editing.id}` : '/employees', {
        method: editing ? 'PUT' : 'POST',
        body: jsonBody(payload),
      })
      setOpen(false)
      toast.success(
        editing ? `Updated ${form.name.trim()}'s profile.` : `Employee account created for ${form.name.trim()}.`,
        editing ? 'Employee Updated' : 'Employee Created'
      )
      await reload()
    } catch (err) {
      const cleanMessage = sanitizeErrorMessage(err, 'Unable to save employee details. Please try again.')
      const mapped = extractFieldErrors(err)
      if (hasFieldErrors(mapped)) {
        setFieldErrors(mapped)
        focusFirstInvalidField(mapped, formRef.current)
      } else {
        setFormError(cleanMessage)
      }
      toast.error(cleanMessage, editing ? 'Update Failed' : 'Creation Failed')
    } finally {
      setSaving(false)
    }
  }

  async function deactivate(employee: Employee) {
    if (!window.confirm(`Deactivate ${employee.name}? Existing CRM history will be preserved.`)) return
    try {
      await hrApi(`/employees/${employee.id}`, { method: 'DELETE' })
      toast.info(`${employee.name} has been deactivated.`, 'Employee Deactivated')
      await reload()
    } catch (err) {
      toast.error(sanitizeErrorMessage(err, 'Could not deactivate employee.'), 'Action Failed')
    }
  }

  async function deleteInactiveEmployee(employee: Employee) {
    if (!window.confirm(`Delete ${employee.name} from Employees? All past payments, sales, and payroll history will be preserved.`)) return
    await hrApi(`/employees/${employee.id}?remove=true`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Employees" description="Live employee accounts, HR profiles, team assignments and compensation details." actionLabel="Add Employee" onAction={openCreate} onRefresh={reload} />

      {/* Download button — exports the currently filtered employee list as PDF */}
      <div className="flex justify-end">
        <Button
          variant="outline"
          onClick={() => void downloadFilteredPDF()}
          disabled={filtered.length === 0 || pdfDownloading}
          className="flex items-center gap-2 text-sm bg-orange-500 text-white hover:bg-orange-600 border-orange-500"
        >
          {pdfDownloading ? (
            <>
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 00-8 8h4z" />
              </svg>
              Generating PDF...
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              Download PDF {filtered.length > 0 && <span className="opacity-70">({filtered.length})</span>}
            </>
          )}
        </Button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[1fr_180px] dark:border-gray-800 dark:bg-gray-900">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name, employee ID, email, department or team" className={`${hrInputClass} pl-9`} />
        </div>
        <select value={status} onChange={event => setStatus(event.target.value)} className={hrInputClass}>
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {/* Birthday filter banner */}
      {birthdayFilter && (
        <div className="flex items-center gap-3 rounded-2xl border border-pink-200 bg-pink-50 px-4 py-3 dark:border-pink-900/40 dark:bg-pink-950/20">
          <span className="text-lg">🎂</span>
          <p className="flex-1 text-sm font-medium text-pink-700 dark:text-pink-300">
            Showing employees with birthdays in the next 7 days
            {filtered.length > 0 ? ` — ${filtered.length} found` : ' — none this week'}
          </p>
          <a href="/hr/employees" className="text-xs font-semibold text-pink-600 hover:underline dark:text-pink-400">
            Clear filter
          </a>
        </div>
      )}

      {/* New this month filter banner */}
      {newThisMonthFilter && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <span className="text-lg">🆕</span>
          <p className="flex-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
            Showing employees who joined in
          </p>
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 dark:bg-gray-800 dark:text-emerald-300"
          >
            {monthOptions.map(opt => (
              <option key={opt.key} value={opt.key}>{opt.label}</option>
            ))}
          </select>
          <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">— {filtered.length} found</span>
          <a href="/hr/employees" className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
            Clear filter
          </a>
        </div>
      )}

      <HRDataState loading={loading} error={error} empty={filtered.length === 0} emptyLabel={data.employees.length ? 'No employees match the current filters.' : 'No employees exist in the live database.'}>
        <HRTable>
          <thead><tr><HRTh>#</HRTh><HRTh>Employee</HRTh><HRTh>Department</HRTh><HRTh>Team / Manager</HRTh><HRTh>Joined</HRTh><HRTh>Base Salary</HRTh><HRTh>Status</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>
            {paginatedFiltered.map((employee, index) => (
              <tr
                key={employee.id}
                className="cursor-pointer border-t border-gray-100 hover:bg-orange-50/40 dark:border-gray-800 dark:hover:bg-orange-950/10"
                onClick={() => {
                  setViewing(employee)
                  setViewingDocs([])
                  setViewingDocsLoading(true)
                  Promise.all([
                    hrApi('/documents').then((res: any) => {
                      const allDocs: EmployeeDocument[] = res.documents || []
                      return allDocs.filter((d: EmployeeDocument) => d.userId === employee.id)
                    }).catch(() => [] as EmployeeDocument[]),
                    hrApi(`/employee-uploads?employeeId=${employee.employeeId || ''}`).then((res: any) => {
                      const uploads: any[] = res.uploads || []
                      // Map Firebase uploads to EmployeeDocument shape
                      return uploads.map((u: any): EmployeeDocument => ({
                        id: u.id,
                        userId: employee.id,
                        employeeName: employee.name,
                        employeeCode: employee.employeeId || null,
                        name: u.documentName || u.documentType || 'Document',
                        documentType: u.documentType || 'OTHER',
                        fileUrl: u.fileUrl || '',
                        issuedAt: u.uploadedAt || null,
                        expiresAt: null,
                        status: u.status || 'ACTIVE',
                        notes: u.notes || null,
                      }))
                    }).catch(() => [] as EmployeeDocument[]),
                  ]).then(([dbDocs, firebaseDocs]) => {
                    // Merge both sources, db docs first
                    setViewingDocs([...dbDocs, ...firebaseDocs])
                  }).finally(() => setViewingDocsLoading(false))
                }}
              >
                <HRTd><span className="text-sm font-semibold tabular-nums text-gray-400">{(page - 1) * PAGE_SIZE + index + 1}</span></HRTd>
                <HRTd>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9"><AvatarFallback className="bg-orange-50 text-xs font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">{initials(employee.name)}</AvatarFallback></Avatar>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-gray-100">{employee.name}</p>
                      <p className="max-w-56 truncate text-xs text-gray-400">{employee.employeeId || 'No employee ID'} · {employee.email}</p>
                    </div>
                  </div>
                </HRTd>
                <HRTd><p className="font-medium text-gray-800 dark:text-gray-200">{employee.department}</p><p className="text-xs text-gray-400">{employee.designation || ((employee.role === 'LEAD_GEN_TEAM_LEADER' || (employee.role === 'TEAM_LEADER' && isLeadGenAccount(employee))) ? 'Lead Gen Team Leader' : employee.role === 'TEAM_LEADER' ? 'Team Leader' : employee.role === 'TECH' ? 'Tech Member' : isLeadGenAccount(employee) ? 'Lead Gen Specialist' : 'Inside Sales Specialist')}</p></HRTd>
                <HRTd><p>{employee.teamName || 'Unassigned'}</p><p className="text-xs text-gray-400">{employee.reportingManager || (employee.role === 'TEAM_LEADER' ? 'Team leader' : employee.role === 'TECH' ? 'Tech Team' : 'No manager')}</p></HRTd>
                <HRTd>{formatDate(employee.joiningDate)}</HRTd>
                <HRTd>{formatCurrency(employee.baseSalary)}</HRTd>
                <HRTd><HRStatus value={employee.isActive ? 'ACTIVE' : 'INACTIVE'} /></HRTd>
                <HRTd>
                  <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(employee)} aria-label={`Edit ${employee.name}`}><Pencil className="h-4 w-4" /></Button>
                    {employee.isActive ? (
                      <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50 hover:text-red-600" onClick={() => void deactivate(employee)} aria-label={`Deactivate ${employee.name}`} title="Deactivate employee"><UserX className="h-4 w-4" /></Button>
                    ) : (
                      <Button variant="ghost" size="icon" className="text-red-500 hover:bg-red-50 hover:text-red-600" onClick={() => void deleteInactiveEmployee(employee)} aria-label={`Delete ${employee.name}`} title="Delete inactive employee"><Trash2 className="h-4 w-4" /></Button>
                    )}
                  </div>
                </HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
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
      </HRDataState>

      {/* ── Employee Detail Modal ── */}
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title="Employee Profile" size="xl">
        {viewing && (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4 rounded-2xl bg-orange-50 p-4 dark:bg-orange-950/20">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="bg-orange-100 text-2xl font-bold text-orange-700 dark:bg-orange-900 dark:text-orange-300">
                  {initials(viewing.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">{viewing.name}</h2>
                <p className="text-sm text-gray-500">{viewing.designation || ((viewing.role === 'LEAD_GEN_TEAM_LEADER' || (viewing.role === 'TEAM_LEADER' && isLeadGenAccount(viewing))) ? 'Lead Gen Team Leader' : viewing.role === 'TEAM_LEADER' ? 'Team Leader' : viewing.role === 'TECH' ? 'Tech Member' : isLeadGenAccount(viewing) ? 'Lead Gen Specialist' : 'Inside Sales Specialist')} · {viewing.employeeId || 'No ID'}</p>
                <div className="mt-1"><HRStatus value={viewing.isActive ? 'ACTIVE' : 'INACTIVE'} /></div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  size="sm"
                  className="bg-orange-500 text-white hover:bg-orange-600"
                  disabled={profilePdfLoading}
                  onClick={() => viewing && void downloadProfilePDF(viewing)}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" /> {profilePdfLoading ? 'Generating…' : 'Download PDF'}
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setViewing(null); openEdit(viewing) }}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
                </Button>
              </div>
            </div>

            {/* Sections */}
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Contact */}
              <Section title="Contact" icon={<Mail className="h-4 w-4 text-blue-500" />}>
                <DetailRow label="Email" value={viewing.email} />
                <DetailRow label="Mobile" value={viewing.mobile} />
              </Section>

              {/* Employment */}
              <Section title="Employment" icon={<Building2 className="h-4 w-4 text-orange-500" />}>
                <DetailRow label="Department" value={viewing.department} />
                <DetailRow label="Specialization" value={viewing.specialization} />
                <DetailRow label="Employment Type" value={viewing.employmentType.replace(/_/g, ' ')} />
                <DetailRow label="Joining Date" value={formatDate(viewing.joiningDate)} />
                <DetailRow label="Onboarding Date" value={formatDate(viewing.onboardingDate)} />
              </Section>

              {/* Team */}
              <Section title="Team" icon={<User className="h-4 w-4 text-purple-500" />}>
                <DetailRow label="Team" value={viewing.teamName || 'Unassigned'} />
                <DetailRow label="Reporting Manager" value={viewing.reportingManager || '—'} />
                <DetailRow label="Role" value={(viewing.role === 'LEAD_GEN_TEAM_LEADER' || (viewing.role === 'TEAM_LEADER' && isLeadGenAccount(viewing))) ? 'Lead Gen Team Leader' : viewing.role === 'TEAM_LEADER' ? 'Team Leader' : viewing.role === 'TECH' ? 'Tech Member' : viewing.designation || (isLeadGenAccount(viewing) ? 'Lead Gen Employee' : 'Inside Sales Specialist')} />
              </Section>

              {/* Personal */}
              <Section title="Personal" icon={<Calendar className="h-4 w-4 text-pink-500" />}>
                <DetailRow label="Date of Birth" value={formatDate(viewing.dateOfBirth)} />
                <DetailRow label="Gender" value={viewing.gender || '—'} />
                <DetailRow label="Blood Group" value={viewing.notes?.match(/Blood Group: ([^\s|]+)/)?.[1] ?? '—'} />
              </Section>

              {/* Training & Probation */}
              {(viewing.ojtStartDate || viewing.ojtEndDate || viewing.trainingStartDate || viewing.trainingEndDate || viewing.probationPeriod) && (
                <Section title="Training & Probation" icon={<Calendar className="h-4 w-4 text-teal-500" />}>
                  <DetailRow label="OJT Start" value={formatDate(viewing.ojtStartDate)} />
                  <DetailRow label="OJT End" value={formatDate(viewing.ojtEndDate)} />
                  <DetailRow label="Training Start" value={formatDate(viewing.trainingStartDate)} />
                  <DetailRow label="Training End" value={formatDate(viewing.trainingEndDate)} />
                  <DetailRow label="Probation Period" value={viewing.probationPeriod || '—'} />
                </Section>
              )}

              {/* Address */}
              <Section title="Address" icon={<MapPin className="h-4 w-4 text-green-500" />} className="sm:col-span-2">
                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-line">{viewing.address || '—'}</p>
              </Section>

              {/* Emergency */}
              <Section title="Emergency Contact" icon={<Phone className="h-4 w-4 text-red-500" />}>
                <DetailRow label="Name" value={viewing.emergencyContactName || '—'} />
                <DetailRow label="Phone" value={viewing.emergencyContactPhone || '—'} />
              </Section>

              {/* Bank */}
              <Section title="Bank Details" icon={<CreditCard className="h-4 w-4 text-emerald-500" />}>
                <DetailRow label="Bank" value={viewing.bankName || '—'} />
                <DetailRow label="Account" value={viewing.bankAccountNumber || '—'} />
                <DetailRow label="IFSC" value={viewing.bankIfsc || '—'} />
              </Section>

              {/* Statutory */}
              <Section title="Statutory" icon={<Shield className="h-4 w-4 text-violet-500" />}>
                <DetailRow label="PAN" value={viewing.panNumber || '—'} />
                <DetailRow label="UAN" value={viewing.uanNumber || '—'} />
                <DetailRow label="Base Salary" value={formatCurrency(viewing.baseSalary)} />
              </Section>

              {/* Notes */}
              {viewing.notes && (
                <Section title="Notes" icon={<User className="h-4 w-4 text-gray-400" />} className="sm:col-span-2">
                  <p className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-line">{viewing.notes}</p>
                </Section>
              )}

              {/* Documents */}
              <Section title="Documents & Certificates" icon={<FileText className="h-4 w-4 text-blue-500" />} className="sm:col-span-2">
                {viewingDocsLoading ? (
                  <p className="text-xs text-gray-400">Loading documents...</p>
                ) : viewingDocs.length === 0 ? (
                  <p className="text-xs text-gray-400">No documents uploaded for this employee.</p>
                ) : (
                  <div className="space-y-2">
                    {viewingDocs.map(doc => (
                      <div key={doc.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-gray-800 dark:text-gray-100">{doc.name}</p>
                          <p className="text-xs text-gray-400">{doc.documentType} {doc.issuedAt ? `· ${formatDate(doc.issuedAt)}` : ''}</p>
                        </div>
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600 hover:bg-orange-100 dark:bg-orange-950/30 dark:text-orange-400 flex items-center gap-1"
                        >
                          <ExternalLink className="h-3 w-3" /> Open
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </Section>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Add / Edit Modal ── */}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Employee' : 'Add Live Employee'} size="xl">
        <form ref={formRef} onSubmit={save} noValidate className="space-y-5">
          <section>
            <h3 className="mb-3 text-sm font-bold text-gray-900">Account & Employment</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <HRField label="Full name" required field="name" error={fieldErrors.name}>
                <input name="name" aria-invalid={Boolean(fieldErrors.name)} value={form.name} onChange={event => update('name', event.target.value)} className={cn(hrInputClass, fieldErrors.name && hrInputErrorClass)} />
              </HRField>
              <HRField label="Email" required field="email" error={fieldErrors.email}>
                <input name="email" type="email" autoComplete="off" aria-invalid={Boolean(fieldErrors.email)} value={form.email} onChange={event => update('email', event.target.value)} className={cn(hrInputClass, fieldErrors.email && hrInputErrorClass)} />
              </HRField>
              {!editing && (
                <HRField label="Login password" required field="password" error={fieldErrors.password}>
                  <input name="password" type="password" autoComplete="new-password" aria-invalid={Boolean(fieldErrors.password)} value={form.password} onChange={event => update('password', event.target.value)} placeholder="Minimum 8 characters" className={cn(hrInputClass, fieldErrors.password && hrInputErrorClass)} />
                </HRField>
              )}
              <HRField label="Mobile" required field="mobile" error={fieldErrors.mobile}>
                <input name="mobile" type="tel" inputMode="numeric" aria-invalid={Boolean(fieldErrors.mobile)} value={form.mobile} onChange={event => update('mobile', event.target.value)} placeholder="10-digit mobile number" className={cn(hrInputClass, fieldErrors.mobile && hrInputErrorClass)} />
              </HRField>
              <HRField label="Employee ID" field="employeeId" error={fieldErrors.employeeId}>
                <input name="employeeId" autoComplete="off" aria-invalid={Boolean(fieldErrors.employeeId)} value={form.employeeId} onChange={event => update('employeeId', event.target.value)} className={cn(hrInputClass, fieldErrors.employeeId && hrInputErrorClass)} />
              </HRField>
              <HRField label="Role"><select value={form.role} onChange={event => {
                const nextRole = event.target.value
                update('role', nextRole)
                if (nextRole === 'TECH') {
                  update('department', 'Tech')
                } else if (nextRole === 'SALES_MEMBER') {
                  if (!form.department || form.department === 'Lead Generation') update('department', 'Sales')
                  if (form.designation === 'Lead Gen Specialist' || form.designation === 'Lead Gen Team Leader') update('designation', 'Inside Sales Specialist')
                  if (form.specialization.toLowerCase().includes('lead gen')) update('specialization', '')
                } else if (nextRole === 'LEAD_GEN_EMPLOYEE') {
                  if (!form.department || form.department === 'Tech' || form.department === 'Sales') update('department', 'Lead Generation')
                  if (!form.designation || form.designation === 'Inside Sales Specialist' || form.designation === 'Lead Gen Team Leader' || form.designation === 'Team Leader') update('designation', 'Lead Gen Specialist')
                } else if (nextRole === 'LEAD_GEN_TEAM_LEADER') {
                  if (!form.department || form.department === 'Tech' || form.department === 'Sales') update('department', 'Lead Generation')
                  if (!form.designation || form.designation === 'Lead Gen Specialist' || form.designation === 'Inside Sales Specialist' || form.designation === 'Team Leader') update('designation', 'Lead Gen Team Leader')
                  if (!form.teamName) update('teamName', 'Lead Generation')
                } else if (nextRole === 'TEAM_LEADER') {
                  if (!form.department || form.department === 'Lead Generation') update('department', 'Sales')
                  if (form.designation === 'Lead Gen Team Leader' || form.designation === 'Lead Gen Specialist') update('designation', 'Team Leader')
                  if (form.specialization.toLowerCase().includes('lead gen')) update('specialization', '')
                }
              }} className={hrInputClass}><option value="SALES_MEMBER">Inside Sales Specialist</option><option value="LEAD_GEN_EMPLOYEE">Lead Gen Employee</option><option value="TEAM_LEADER">Team Leader</option><option value="LEAD_GEN_TEAM_LEADER">Lead Gen Team Leader</option><option value="TECH">Tech Member</option></select></HRField>
              <HRField label="Designation"><input value={form.designation} onChange={event => update('designation', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Specialization"><input value={form.specialization} onChange={event => update('specialization', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Department" required field="department" error={fieldErrors.department}>
                <input name="department" aria-invalid={Boolean(fieldErrors.department)} value={form.department} onChange={event => update('department', event.target.value)} className={cn(hrInputClass, fieldErrors.department && hrInputErrorClass)} />
              </HRField>
              {(form.role === 'TEAM_LEADER' || form.role === 'LEAD_GEN_TEAM_LEADER') && !editing ? (
                <HRField label="New team name" required field="teamName" error={fieldErrors.teamName}>
                  <input name="teamName" aria-invalid={Boolean(fieldErrors.teamName)} value={form.teamName} onChange={event => update('teamName', event.target.value)} className={cn(hrInputClass, fieldErrors.teamName && hrInputErrorClass)} />
                </HRField>
              ) : form.role === 'TECH' ? (
                <HRField label="Team"><select value={form.teamId} onChange={event => update('teamId', event.target.value)} className={hrInputClass}><option value="">Unassigned</option>{data.teams.map(t => <option key={t.id} value={t.id}>{t.name === 'Tech Team' ? 'Team Rupesh' : t.name}</option>)}</select></HRField>
              ) : (
                <HRField label="Team"><select disabled={editing?.role === 'TEAM_LEADER' || editing?.role === 'LEAD_GEN_TEAM_LEADER'} value={form.teamId} onChange={event => update('teamId', event.target.value)} className={hrInputClass}><option value="">Select team...</option>{data.teams.map(t => <option key={t.id} value={t.id}>{t.name === 'Tech Team' ? 'Team Rupesh' : t.name}</option>)}</select></HRField>
              )}
              <HRField label="Joining date"><input type="date" value={form.joiningDate} onChange={event => update('joiningDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Onboarding date"><input type="date" value={form.onboardingDate} onChange={event => update('onboardingDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Employment type"><select value={form.employmentType} onChange={event => update('employmentType', event.target.value)} className={hrInputClass}><option value="FULL_TIME">Full Time</option><option value="PART_TIME">Part Time</option><option value="CONTRACT">Contract</option><option value="INTERN">Intern</option></select></HRField>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold text-gray-900">Training & Probation</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <HRField label="OJT Start Date"><input type="date" value={form.ojtStartDate} onChange={event => update('ojtStartDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="OJT End Date"><input type="date" value={form.ojtEndDate} onChange={event => update('ojtEndDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Training Start Date"><input type="date" value={form.trainingStartDate} onChange={event => update('trainingStartDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Training End Date"><input type="date" value={form.trainingEndDate} onChange={event => update('trainingEndDate', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Probation Period"><input value={form.probationPeriod} onChange={event => update('probationPeriod', event.target.value)} placeholder="e.g. 3 months, 6 months" className={hrInputClass} /></HRField>
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold text-gray-900">Personal & Emergency</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <HRField label="Date of birth"><input type="date" value={form.dateOfBirth} onChange={event => update('dateOfBirth', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Gender"><input value={form.gender} onChange={event => update('gender', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Emergency contact name"><input value={form.emergencyContactName} onChange={event => update('emergencyContactName', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Emergency phone"><input value={form.emergencyContactPhone} onChange={event => update('emergencyContactPhone', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Current Address" className="sm:col-span-2 lg:col-span-3"><textarea value={form.currentAddress} onChange={event => update('currentAddress', event.target.value)} placeholder="Current residential address" className={hrTextareaClass} /></HRField>
              <HRField label="Permanent Address" className="sm:col-span-2 lg:col-span-3"><textarea value={form.permanentAddress} onChange={event => update('permanentAddress', event.target.value)} placeholder="Permanent residential address" className={hrTextareaClass} /></HRField>
            </div>
          </section>

          {/* Exit details — only show when employee is inactive */}
          {editing && !form.isActive && (
            <section>
              <h3 className="mb-3 text-sm font-bold text-red-600">Exit Details</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <HRField label="Exit Date"><input type="date" value={form.exitDate} onChange={event => update('exitDate', event.target.value)} className={hrInputClass} /></HRField>
                <HRField label="Exit Reason" className="sm:col-span-2"><textarea value={form.exitReason} onChange={event => update('exitReason', event.target.value)} placeholder="Reason for leaving" className={hrTextareaClass} /></HRField>
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-3 text-sm font-bold text-gray-900">Payroll & Statutory</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <HRField label="Base salary" field="baseSalary" error={fieldErrors.baseSalary}>
                <input name="baseSalary" type="number" min="0" aria-invalid={Boolean(fieldErrors.baseSalary)} value={form.baseSalary} onChange={event => update('baseSalary', event.target.value)} className={cn(hrInputClass, fieldErrors.baseSalary && hrInputErrorClass)} />
              </HRField>
              <HRField label="Bank name"><input value={form.bankName} onChange={event => update('bankName', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Account number"><input value={form.bankAccountNumber} onChange={event => update('bankAccountNumber', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="IFSC"><input value={form.bankIfsc} onChange={event => update('bankIfsc', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="PAN"><input value={form.panNumber} onChange={event => update('panNumber', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="UAN"><input value={form.uanNumber} onChange={event => update('uanNumber', event.target.value)} className={hrInputClass} /></HRField>
              <HRField label="Internal notes" className="sm:col-span-2 lg:col-span-3"><textarea value={form.notes} onChange={event => update('notes', event.target.value)} className={hrTextareaClass} /></HRField>
            </div>
          </section>

          {editing && <label className="flex items-center gap-2 text-sm font-medium text-gray-700"><input type="checkbox" checked={form.isActive} onChange={event => update('isActive', event.target.checked)} className="rounded border-gray-300" /> Employee is active</label>}
          {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee & Login'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

// ── Reusable card section ────────────────────────────────────────────────────

function Section({
  title,
  icon,
  children,
  className = '',
}: {
  title: string
  icon: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`rounded-2xl border border-gray-100 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-900/60 ${className}`}>
      <div className="mb-3 flex items-center gap-2">
        {icon}
        <p className="text-xs font-bold uppercase tracking-wide text-gray-500">{title}</p>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-xs text-gray-400">{label}</span>
      <span className="text-right text-xs font-semibold text-gray-800 dark:text-gray-200">{value || '—'}</span>
    </div>
  )
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-orange-500 border-t-transparent" /></div>}>
      <EmployeesPageInner />
    </Suspense>
  )
}
