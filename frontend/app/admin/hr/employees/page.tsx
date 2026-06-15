'use client'

import React, { useMemo, useState } from 'react'
import { Eye, Pencil, Search, UserMinus } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { HRDataState, HRField, HRPageHeader, HRStatus, HRTd, HRTable, HRTh, formatDate, hrInputClass, initials } from '@/components/hr/hr-ui'
import { getAuthRole } from '@/lib/auth'
import { hrFoundationApi, hrJson } from '@/lib/hr-foundation-api'
import { useHrFoundationData } from '@/lib/use-hr-foundation-data'
import type { HrEmployee, HrEmployeeRole, HrEmployeeStatus } from '@/types/hr-foundation'

type Payload = { success: boolean; employees: HrEmployee[] }
const emptyForm = {
  name: '', email: '', phone: '', password: '', employeeCode: '', department: '', designation: '',
  role: 'EMPLOYEE' as HrEmployeeRole, teamLeadId: '', joiningDate: '', status: 'ACTIVE' as HrEmployeeStatus,
  photoUrl: '', emergencyContactName: '', emergencyContactPhone: '',
}

export default function HrEmployeesPage() {
  const { data, loading, error, reload } = useHrFoundationData<Payload>('/employees', { success: true, employees: [] })
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('ALL')
  const [editing, setEditing] = useState<HrEmployee | null>(null)
  const [viewing, setViewing] = useState<HrEmployee | null>(null)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const canManage = ['admin', 'hr'].includes(getAuthRole() || '')

  const rows = useMemo(() => data.employees.filter(employee => {
    const needle = query.trim().toLowerCase()
    const matchesQuery = !needle || [employee.name, employee.email, employee.employeeCode, employee.department, employee.designation].some(value => value.toLowerCase().includes(needle))
    return matchesQuery && (status === 'ALL' || employee.status === status)
  }), [data.employees, query, status])
  const teamLeads = data.employees.filter(employee => employee.role === 'TEAM_LEADER' && employee.status === 'ACTIVE')

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setOpen(true)
  }

  function openEdit(employee: HrEmployee) {
    setEditing(employee)
    setForm({
      name: employee.name, email: employee.email, phone: employee.phone, password: '',
      employeeCode: employee.employeeCode, department: employee.department, designation: employee.designation,
      role: employee.role, teamLeadId: employee.teamLeadId || '', joiningDate: employee.joiningDate.slice(0, 10),
      status: employee.status, photoUrl: employee.photoUrl || '', emergencyContactName: employee.emergencyContactName || '',
      emergencyContactPhone: employee.emergencyContactPhone || '',
    })
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrFoundationApi(editing ? `/employees/${editing.id}` : '/employees', {
        method: editing ? 'PUT' : 'POST',
        body: hrJson(form),
      })
      setOpen(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save employee')
    } finally {
      setSaving(false)
    }
  }

  async function terminate(employee: HrEmployee) {
    if (!window.confirm(`Terminate ${employee.name}? Their attendance and leave history will be preserved.`)) return
    await hrFoundationApi(`/employees/${employee.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Employee Management" description="HR employee directory, reporting lines and employment status." actionLabel={canManage ? 'Add Employee' : undefined} onAction={canManage ? openCreate : undefined} onRefresh={reload} />
      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[1fr_180px]">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search employee, code, department..." className={`${hrInputClass} pl-9`} /></div>
        <select value={status} onChange={event => setStatus(event.target.value)} className={hrInputClass}><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="TERMINATED">Terminated</option></select>
      </div>

      <HRDataState loading={loading} error={error} empty={rows.length === 0} emptyLabel="No employees match the current view." onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Department</HRTh><HRTh>Team Lead</HRTh><HRTh>Joined</HRTh><HRTh>Status</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>{rows.map(employee => (
            <tr key={employee.id} className="border-t border-gray-100 hover:bg-gray-50">
              <HRTd><div className="flex items-center gap-3"><Avatar className="h-9 w-9"><AvatarFallback className="bg-orange-50 text-xs font-bold text-orange-700">{initials(employee.name)}</AvatarFallback></Avatar><div><p className="font-semibold text-gray-900">{employee.name}</p><p className="text-xs text-gray-400">{employee.employeeCode} - {employee.email}</p></div></div></HRTd>
              <HRTd><p className="font-medium text-gray-800">{employee.department}</p><p className="text-xs text-gray-400">{employee.designation}</p></HRTd>
              <HRTd>{employee.teamLeadName || (employee.role === 'TEAM_LEADER' ? 'Team Lead' : 'Unassigned')}</HRTd>
              <HRTd>{formatDate(employee.joiningDate)}</HRTd>
              <HRTd><HRStatus value={employee.status} /></HRTd>
              <HRTd><div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => setViewing(employee)}><Eye className="mr-1 h-3.5 w-3.5" />View</Button>{canManage && <Button size="icon" variant="ghost" onClick={() => openEdit(employee)} aria-label={`Edit ${employee.name}`}><Pencil className="h-4 w-4" /></Button>}{canManage && employee.status !== 'TERMINATED' && <Button size="icon" variant="ghost" className="text-red-500" onClick={() => void terminate(employee)} aria-label={`Terminate ${employee.name}`}><UserMinus className="h-4 w-4" /></Button>}</div></HRTd>
            </tr>
          ))}</tbody>
        </HRTable>
      </HRDataState>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title="Employee Details">
        {viewing && <div className="space-y-4"><div><h3 className="text-xl font-bold text-gray-900">{viewing.name}</h3><p className="text-sm text-gray-500">{viewing.employeeCode} - {viewing.designation}</p></div><div className="grid gap-3 sm:grid-cols-2">{[
          ['Email', viewing.email], ['Phone', viewing.phone], ['Department', viewing.department], ['Team Lead', viewing.teamLeadName || '-'],
          ['Joining Date', formatDate(viewing.joiningDate)], ['Emergency Contact', viewing.emergencyContactName || '-'], ['Emergency Phone', viewing.emergencyContactPhone || '-'],
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-gray-50 p-3"><p className="text-xs font-semibold uppercase text-gray-400">{label}</p><p className="mt-1 text-sm font-semibold text-gray-800">{value}</p></div>)}</div></div>}
      </Modal>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Employee' : 'Add Employee'} size="lg">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Full name"><input required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Employee code"><input required value={form.employeeCode} onChange={event => setForm(current => ({ ...current, employeeCode: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Email"><input required type="email" disabled={Boolean(editing)} value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Phone"><input required value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value }))} className={hrInputClass} /></HRField>
            {!editing && <HRField label="Login password"><input required minLength={8} type="password" value={form.password} onChange={event => setForm(current => ({ ...current, password: event.target.value }))} className={hrInputClass} /></HRField>}
            <HRField label="Role"><select disabled={Boolean(editing)} value={form.role} onChange={event => setForm(current => ({ ...current, role: event.target.value as HrEmployeeRole }))} className={hrInputClass}><option value="EMPLOYEE">Employee</option><option value="TEAM_LEADER">Team Lead</option></select></HRField>
            <HRField label="Department"><input required value={form.department} onChange={event => setForm(current => ({ ...current, department: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Designation"><input required value={form.designation} onChange={event => setForm(current => ({ ...current, designation: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Team lead"><select value={form.teamLeadId} onChange={event => setForm(current => ({ ...current, teamLeadId: event.target.value }))} className={hrInputClass}><option value="">Unassigned</option>{teamLeads.filter(lead => lead.id !== editing?.id).map(lead => <option key={lead.id} value={lead.id}>{lead.name}</option>)}</select></HRField>
            <HRField label="Joining date"><input required type="date" value={form.joiningDate} onChange={event => setForm(current => ({ ...current, joiningDate: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Status"><select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as HrEmployeeStatus }))} className={hrInputClass}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="TERMINATED">Terminated</option></select></HRField>
            <HRField label="Photo URL"><input type="url" value={form.photoUrl} onChange={event => setForm(current => ({ ...current, photoUrl: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Emergency contact"><input value={form.emergencyContactName} onChange={event => setForm(current => ({ ...current, emergencyContactName: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Emergency phone"><input value={form.emergencyContactPhone} onChange={event => setForm(current => ({ ...current, emergencyContactPhone: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
