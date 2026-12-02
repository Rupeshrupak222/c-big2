'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, Eye, Pencil, UserMinus, Plus } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { HRDataState, HRField, HRPageHeader, HRStatus, HRTd, HRTable, HRTh, formatDate, hrInputClass, hrInputErrorClass, hrTextareaClass, initials } from '@/components/hr/hr-ui'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'
import { hrFoundationApi, hrJson } from '@/lib/hr-foundation-api'
import { isLeadGenAccount } from '@/lib/lead-gen'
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

type Employee = {
  id: string; name: string; email: string; mobile: string; employeeId?: string
  designation?: string; specialization?: string; department: string; role: string; isLeadGen?: boolean
  teamName?: string; reportingManager?: string; isActive: boolean; joiningDate?: string
  baseSalary?: number; employmentType?: string; gender?: string; dateOfBirth?: string
  address?: string; emergencyContactName?: string; emergencyContactPhone?: string
  bankName?: string; bankAccountNumber?: string; bankIfsc?: string
  panNumber?: string; uanNumber?: string; notes?: string
}

type Payload = { success: boolean; employees: Employee[]; teams: { id: string; name: string }[] }

const emptyForm = {
  name: '', email: '', mobile: '', password: '', employeeId: '', designation: '',
  specialization: '', department: '', role: 'SALES_MEMBER', teamId: '',
  joiningDate: '', employmentType: 'FULL_TIME', baseSalary: '', gender: '',
  dateOfBirth: '', address: '', emergencyContactName: '', emergencyContactPhone: '',
  bankName: '', bankAccountNumber: '', bankIfsc: '', panNumber: '', uanNumber: '',
  notes: '', teamName: '',
}

type LeadGenCheckEmployee = Pick<
  Employee,
  'role' | 'email' | 'employeeId' | 'department' | 'designation' | 'specialization' | 'teamName' | 'isLeadGen'
>

function isLeadGenRecord(e: LeadGenCheckEmployee) {
  return isLeadGenAccount(e)
}

function roleLabel(role: string, employee?: LeadGenCheckEmployee) {
  if (employee && role === 'SALES_MEMBER' && isLeadGenRecord(employee)) {
    return 'Lead Gen Employee'
  }
  if (employee && role === 'TEAM_LEADER' && isLeadGenRecord(employee)) {
    return 'Lead Gen Team Leader'
  }
  const map: Record<string, string> = {
    ADMIN: 'Admin',
    SUPER_ADMIN: 'Super Admin',
    HR: 'HR',
    TEAM_LEADER: 'Team Leader',
    LEAD_GEN_TEAM_LEADER: 'Lead Gen Team Leader',
    SALES_MEMBER: 'Inside Sales Specialist',
    LEAD_GEN_EMPLOYEE: 'Lead Gen Employee',
    TECH_LEAD: 'Tech Team Leader',
    TECH: 'Tech Member',
  }
  return map[role] || role.replace(/_/g, ' ')
}

function roleBadgeColor(role: string, employee?: LeadGenCheckEmployee) {
  if (employee && role === 'SALES_MEMBER' && isLeadGenRecord(employee)) {
    return 'bg-purple-50 text-purple-700 border-purple-200'
  }
  if (employee && role === 'TEAM_LEADER' && isLeadGenRecord(employee)) {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200'
  }
  const colors: Record<string, string> = {
    SALES_MEMBER: 'bg-red-50 text-red-700 border-red-200',
    LEAD_GEN_EMPLOYEE: 'bg-purple-50 text-purple-700 border-purple-200',
    TEAM_LEADER: 'bg-blue-50 text-blue-700 border-blue-200',
    LEAD_GEN_TEAM_LEADER: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    HR: 'bg-orange-50 text-orange-700 border-orange-200',
    TECH: 'bg-green-50 text-green-700 border-green-200',
    TECH_LEAD: 'bg-green-50 text-green-700 border-green-200',
    ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
    SUPER_ADMIN: 'bg-purple-50 text-purple-700 border-purple-200',
  }
  return colors[role] || 'bg-gray-50 text-gray-700 border-gray-200'
}

export default function AdminEmployeesPage() {
  const { data, loading, error, reload } = useHrFoundationData<Payload>('/employees', { success: true, employees: [], teams: [] })
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('ALL')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [viewing, setViewing] = useState<Employee | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const formRef = useRef<HTMLFormElement>(null)

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  const rows = useMemo(() => data.employees.filter(e => {
    // Never show admin/super-admin accounts in the employee list
    if (e.role === 'ADMIN' || e.role === 'SUPER_ADMIN') return false
    // Only show active employees by default
    if (!e.isActive) return false
    const needle = query.trim().toLowerCase()
    const q = !needle || [e.name, e.email, e.mobile, e.employeeId, e.department, e.designation].some(v => v?.toLowerCase().includes(needle))
    const r =
      roleFilter === 'ALL' ||
      (roleFilter === 'LEAD_GEN_EMPLOYEE'
        ? (e.role === 'SALES_MEMBER' && isLeadGenRecord(e))
        : roleFilter === 'SALES_MEMBER'
          ? (e.role === 'SALES_MEMBER' && !isLeadGenRecord(e))
          : roleFilter === 'LEAD_GEN_TEAM_LEADER'
            ? (e.role === 'LEAD_GEN_TEAM_LEADER' || (e.role === 'TEAM_LEADER' && isLeadGenRecord(e)))
            : roleFilter === 'TEAM_LEADER'
              ? (e.role === 'TEAM_LEADER' && !isLeadGenRecord(e))
              : e.role === roleFilter)
    return q && r
  }), [data.employees, query, roleFilter])

  useEffect(() => { setPage(1) }, [query, roleFilter])

  const paginatedRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openCreate() { setEditing(null); setForm(emptyForm); setFormError(''); setFieldErrors({}); setOpen(true) }
  function openEdit(e: Employee) {
    setEditing(e)
    const editRole = (e.role === 'SALES_MEMBER' && isLeadGenRecord(e))
      ? 'LEAD_GEN_EMPLOYEE'
      : (e.role === 'TEAM_LEADER' && isLeadGenRecord(e))
        ? 'LEAD_GEN_TEAM_LEADER'
        : e.role
    setForm({ ...emptyForm, name: e.name, email: e.email, mobile: e.mobile, employeeId: e.employeeId || '', designation: e.designation || '', specialization: e.specialization || '', department: e.department, role: editRole, joiningDate: e.joiningDate?.slice(0, 10) || '', employmentType: e.employmentType || 'FULL_TIME', baseSalary: String(e.baseSalary ?? ''), gender: e.gender || '', dateOfBirth: e.dateOfBirth?.slice(0, 10) || '', address: e.address || '', emergencyContactName: e.emergencyContactName || '', emergencyContactPhone: e.emergencyContactPhone || '', bankName: e.bankName || '', bankAccountNumber: e.bankAccountNumber || '', bankIfsc: e.bankIfsc || '', panNumber: e.panNumber || '', uanNumber: e.uanNumber || '', notes: e.notes || '', password: '', teamId: '', teamName: e.teamName || '' })
    setFormError(''); setFieldErrors({}); setOpen(true)
  }

  function validateForm(): Record<string, string> {
    const errors: Record<string, string> = {}
    const nameErr = validateRequired(form.name, 'Full name')
    if (nameErr) errors.name = nameErr

    if (!editing) {
      const emailErr = validateEmail(form.email)
      if (emailErr) errors.email = emailErr
    }

    const mobileErr = validateMobile(form.mobile, { label: 'Mobile number' })
    if (mobileErr) errors.mobile = mobileErr

    if (!editing) {
      const passErr = validatePassword(form.password, { minLength: 8 })
      if (passErr) errors.password = passErr
    }

    if (!editing && (form.role === 'TEAM_LEADER' || form.role === 'LEAD_GEN_TEAM_LEADER')) {
      const teamErr = validateRequired(form.teamName, 'Team name')
      if (teamErr) errors.teamName = teamErr
    }

    const deptErr = validateRequired(form.department, 'Department')
    if (deptErr) errors.department = deptErr

    const salaryErr = validateNumber(form.baseSalary, { label: 'Base salary', min: 0 })
    if (salaryErr) errors.baseSalary = salaryErr

    return errors
  }

  async function save(ev: React.FormEvent) {
    ev.preventDefault()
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
      await hrFoundationApi(editing ? `/employees/${editing.id}` : '/employees', { method: editing ? 'PUT' : 'POST', body: hrJson(payload) })
      setOpen(false)
      toast.success(
        editing ? `Updated ${form.name.trim()}'s profile.` : `Employee account created for ${form.name.trim()}.`,
        editing ? 'Employee Updated' : 'Employee Created'
      )
      await reload()
    } catch (err) {
      const cleanMessage = sanitizeErrorMessage(err, 'Unable to save employee details. Please check your entries.')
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

  async function deactivate(e: Employee) {
    if (!confirm(`Deactivate ${e.name}?`)) return
    try {
      await hrFoundationApi(`/employees/${e.id}`, { method: 'DELETE' })
      toast.info(`${e.name} has been deactivated.`, 'Employee Deactivated')
      await reload()
    } catch (err) {
      toast.error(sanitizeErrorMessage(err, 'Could not deactivate employee.'), 'Action Failed')
    }
  }

  const f = (k: keyof typeof emptyForm) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const val = ev.target.value
    setFieldErrors(prev => (prev[k] ? { ...prev, [k]: '' } : prev))
    setFormError('')
    setForm(p => {
      const next = { ...p, [k]: val }
      if (k === 'role') {
        if (val === 'LEAD_GEN_EMPLOYEE') {
          if (!p.department || p.department === 'Tech' || p.department === 'Sales') next.department = 'Lead Generation'
          if (!p.designation || p.designation === 'Lead Gen Team Leader' || p.designation === 'Inside Sales Specialist') next.designation = 'Lead Gen Specialist'
        } else if (val === 'LEAD_GEN_TEAM_LEADER') {
          if (!p.department || p.department === 'Tech' || p.department === 'Sales') next.department = 'Lead Generation'
          if (!p.designation || p.designation === 'Lead Gen Specialist' || p.designation === 'Team Leader' || p.designation === 'Inside Sales Specialist') next.designation = 'Lead Gen Team Leader'
          if (!p.teamName) next.teamName = 'Lead Generation'
        } else if (val === 'TEAM_LEADER') {
          if (!p.department || p.department === 'Lead Generation') next.department = 'Sales'
          if (p.designation === 'Lead Gen Team Leader' || p.designation === 'Lead Gen Specialist') next.designation = 'Team Leader'
          if (p.specialization.toLowerCase().includes('lead gen')) next.specialization = ''
        } else if (val === 'SALES_MEMBER') {
          if (!p.department || p.department === 'Lead Generation') next.department = 'Sales'
          if (p.designation === 'Lead Gen Specialist' || p.designation === 'Lead Gen Team Leader') next.designation = 'Inside Sales Specialist'
          if (p.specialization.toLowerCase().includes('lead gen')) next.specialization = ''
        } else if (val === 'TECH' && !p.department) {
          next.department = 'Tech'
        }
      }
      return next
    })
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Employees" description="Manage all team members and staff." actionLabel="Add Employee" onAction={openCreate} onRefresh={reload} />

      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white dark:bg-gray-900 p-4 sm:grid-cols-[1fr_220px]">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name, email, code…" className={`${hrInputClass} pl-9`} /></div>
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className={hrInputClass}>
          <option value="ALL">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="HR">HR</option>
          <option value="TEAM_LEADER">Team Leader</option>
          <option value="LEAD_GEN_TEAM_LEADER">Lead Gen Team Leader</option>
          <option value="SALES_MEMBER">Inside Sales Specialist</option>
          <option value="LEAD_GEN_EMPLOYEE">Lead Gen Employee</option>
          <option value="TECH_LEAD">Tech Team Leader</option>
          <option value="TECH">Tech Member</option>
        </select>
      </div>

      <HRDataState loading={loading} error={error} empty={rows.length === 0} emptyLabel="No employees found." onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Department</HRTh><HRTh>Role</HRTh><HRTh>Team</HRTh><HRTh>Joined</HRTh><HRTh>Status</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>{paginatedRows.map(e => (
            <tr key={e.id} className="border-t border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50">
              <HRTd><div className="flex items-center gap-3"><Avatar className="h-9 w-9"><AvatarFallback className="bg-orange-50 text-xs font-bold text-orange-700">{initials(e.name)}</AvatarFallback></Avatar><div><p className="font-semibold text-gray-900 dark:text-white">{e.name}</p><p className="text-xs text-gray-400">{e.employeeId || e.email}</p></div></div></HRTd>
              <HRTd><p className="font-medium">{e.department}</p><p className="text-xs text-gray-400">{e.designation}</p></HRTd>
              <HRTd><span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${roleBadgeColor(e.role, e)}`}>{roleLabel(e.role, e)}</span></HRTd>
              <HRTd>{e.teamName || '—'}</HRTd>
              <HRTd>{formatDate(e.joiningDate)}</HRTd>
              <HRTd><HRStatus value={e.isActive ? 'ACTIVE' : 'INACTIVE'} /></HRTd>
              <HRTd><div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => setViewing(e)}><Eye className="mr-1 h-3.5 w-3.5" />View</Button>
                <Button size="icon" variant="ghost" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                {e.isActive && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => void deactivate(e)}><UserMinus className="h-4 w-4" /></Button>}
              </div></HRTd>
            </tr>
          ))}</tbody>
        </HRTable>
        {rows.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, rows.length)} of {rows.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(rows.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(rows.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </HRDataState>

      {/* View Modal */}
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title="Employee Details">
        {viewing && <div className="space-y-4">
          <div><h3 className="text-xl font-bold text-gray-900">{viewing.name}</h3><p className="text-sm text-gray-500">{viewing.employeeId} · {viewing.designation}</p></div>
          <div className="grid gap-3 sm:grid-cols-2">{[
            ['Email', viewing.email], ['Mobile', viewing.mobile], ['Department', viewing.department],
            ['Role', roleLabel(viewing.role, viewing)], ['Team', viewing.teamName || '—'], ['Employment Type', viewing.employmentType || '—'],
            ['Base Salary', viewing.baseSalary ? `₹${viewing.baseSalary.toLocaleString('en-IN')}` : '—'],
            ['Joined', formatDate(viewing.joiningDate)], ['PAN', viewing.panNumber || '—'],
            ['Bank', viewing.bankName || '—'], ['IFSC', viewing.bankIfsc || '—'],
            ['Emergency Contact', viewing.emergencyContactName || '—'],
            ['Emergency Phone', viewing.emergencyContactPhone || '—'],
          ].map(([label, value]) => <div key={label} className="rounded-xl bg-gray-50 p-3"><p className="text-xs font-semibold uppercase text-gray-400">{label}</p><p className="mt-1 text-sm font-semibold text-gray-800">{value}</p></div>)}</div>
        </div>}
      </Modal>

      {/* Add/Edit Modal */}
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Employee' : 'Add Employee'} size="lg">
        <form ref={formRef} onSubmit={save} noValidate className="space-y-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide">Basic Info</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Full name" required field="name" error={fieldErrors.name}>
              <input
                name="name"
                aria-invalid={Boolean(fieldErrors.name)}
                value={form.name}
                onChange={f('name')}
                placeholder="e.g. Aarav Reddy"
                className={cn(hrInputClass, fieldErrors.name && hrInputErrorClass)}
              />
            </HRField>
            <HRField label="Employee ID" field="employeeId" error={fieldErrors.employeeId}>
              <input
                name="employeeId"
                autoComplete="off"
                aria-invalid={Boolean(fieldErrors.employeeId)}
                value={form.employeeId}
                onChange={f('employeeId')}
                placeholder={form.role === 'LEAD_GEN_EMPLOYEE' ? 'e.g. ADP1601' : 'e.g. ADY001'}
                className={cn(hrInputClass, fieldErrors.employeeId && hrInputErrorClass)}
              />
            </HRField>
            <HRField label="Email" required field="email" error={fieldErrors.email}>
              <input
                name="email"
                type="email"
                autoComplete="off"
                aria-invalid={Boolean(fieldErrors.email)}
                disabled={Boolean(editing)}
                value={form.email}
                onChange={f('email')}
                placeholder="name@adyapan.com"
                className={cn(hrInputClass, fieldErrors.email && hrInputErrorClass)}
              />
            </HRField>
            <HRField label="Mobile" required field="mobile" error={fieldErrors.mobile}>
              <input
                name="mobile"
                type="tel"
                inputMode="numeric"
                aria-invalid={Boolean(fieldErrors.mobile)}
                value={form.mobile}
                onChange={f('mobile')}
                placeholder="10-digit mobile number"
                className={cn(hrInputClass, fieldErrors.mobile && hrInputErrorClass)}
              />
            </HRField>
            {!editing && (
              <HRField label="Password" required field="password" error={fieldErrors.password}>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  value={form.password}
                  onChange={f('password')}
                  placeholder="Minimum 8 characters"
                  className={cn(hrInputClass, fieldErrors.password && hrInputErrorClass)}
                />
              </HRField>
            )}
            <HRField label="Role" field="role" error={fieldErrors.role}>
              <select name="role" value={form.role} onChange={f('role')} className={hrInputClass}>
                <option value="SALES_MEMBER">Inside Sales Specialist</option>
                <option value="LEAD_GEN_EMPLOYEE">Lead Gen Employee</option>
                <option value="TEAM_LEADER">Team Leader</option>
                <option value="LEAD_GEN_TEAM_LEADER">Lead Gen Team Leader</option>
                <option value="HR">HR</option>
                <option value="TECH">Tech Member</option>
                <option value="TECH_LEAD">Tech Team Leader</option>
                <option value="ADMIN">Admin</option>
              </select>
            </HRField>
            {!editing && (form.role === 'TEAM_LEADER' || form.role === 'LEAD_GEN_TEAM_LEADER') && (
              <HRField label="Team name" required field="teamName" error={fieldErrors.teamName}>
                <input
                  name="teamName"
                  aria-invalid={Boolean(fieldErrors.teamName)}
                  value={form.teamName}
                  onChange={f('teamName')}
                  placeholder="e.g. Sales Alpha or Lead Generation"
                  className={cn(hrInputClass, fieldErrors.teamName && hrInputErrorClass)}
                />
              </HRField>
            )}
            {!editing && (form.role === 'SALES_MEMBER' || form.role === 'LEAD_GEN_EMPLOYEE') && (
              <HRField label="Team" field="teamId">
                <select name="teamId" value={form.teamId} onChange={f('teamId')} className={hrInputClass}>
                  <option value="">Unassigned</option>
                  {data.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </HRField>
            )}
          </div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide pt-2">Work Details</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Department" required field="department" error={fieldErrors.department}>
              <input
                name="department"
                aria-invalid={Boolean(fieldErrors.department)}
                value={form.department}
                onChange={f('department')}
                placeholder="e.g. Sales or Lead Generation"
                className={cn(hrInputClass, fieldErrors.department && hrInputErrorClass)}
              />
            </HRField>
            <HRField label="Designation" field="designation" error={fieldErrors.designation}>
              <input
                name="designation"
                value={form.designation}
                onChange={f('designation')}
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Joining date" field="joiningDate">
              <input name="joiningDate" type="date" value={form.joiningDate} onChange={f('joiningDate')} className={hrInputClass} />
            </HRField>
            <HRField label="Employment type" field="employmentType">
              <select name="employmentType" value={form.employmentType} onChange={f('employmentType')} className={hrInputClass}>
                <option value="FULL_TIME">Full Time</option>
                <option value="PART_TIME">Part Time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERN">Intern</option>
              </select>
            </HRField>
            <HRField label="Base salary (₹)" field="baseSalary" error={fieldErrors.baseSalary}>
              <input
                name="baseSalary"
                type="number"
                min="0"
                aria-invalid={Boolean(fieldErrors.baseSalary)}
                value={form.baseSalary}
                onChange={f('baseSalary')}
                className={cn(hrInputClass, fieldErrors.baseSalary && hrInputErrorClass)}
              />
            </HRField>
            <HRField label="Gender" field="gender">
              <select name="gender" value={form.gender} onChange={f('gender')} className={hrInputClass}>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </HRField>
          </div>
          {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Employee'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
