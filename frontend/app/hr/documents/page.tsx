'use client'

import React, { useMemo, useState } from 'react'
import { ExternalLink, Pencil, Search, Trash2 } from 'lucide-react'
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
  formatDate,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, EmployeeDocument } from '@/types/hr'

type DocumentsPayload = { success: boolean; documents: EmployeeDocument[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

const emptyForm = { userId: '', name: '', documentType: 'Employment Contract', fileUrl: '', issuedAt: '', expiresAt: '', status: 'ACTIVE', notes: '' }

export default function DocumentsPage() {
  const { data, loading, error, reload } = useHrData<DocumentsPayload>('/documents', { success: true, documents: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeDocument | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return !needle ? data.documents : data.documents.filter(row =>
      [row.employeeName, row.employeeCode || '', row.name, row.documentType].some(value => value.toLowerCase().includes(needle)),
    )
  }, [data.documents, query])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setOpen(true)
  }

  function openEdit(row: EmployeeDocument) {
    setEditing(row)
    setForm({
      userId: row.userId,
      name: row.name,
      documentType: row.documentType,
      fileUrl: row.fileUrl,
      issuedAt: row.issuedAt?.slice(0, 10) || '',
      expiresAt: row.expiresAt?.slice(0, 10) || '',
      status: row.status,
      notes: row.notes || '',
    })
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi(editing ? `/documents/${editing.id}` : '/documents', {
        method: editing ? 'PUT' : 'POST',
        body: jsonBody(form),
      })
      setOpen(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save document')
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: EmployeeDocument) {
    if (!window.confirm(`Delete ${row.name} for ${row.employeeName}?`)) return
    await hrApi(`/documents/${row.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Documents" description="Maintain employee document metadata and secure source links in the live database." actionLabel="Add Document" onAction={openCreate} onRefresh={reload} />

      <div className="relative rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search employee, ID, document name or type" className={`${hrInputClass} pl-9`} />
      </div>

      <HRDataState loading={loading || employeesData.loading} error={error || employeesData.error} empty={rows.length === 0} emptyLabel={data.documents.length ? 'No documents match your search.' : 'No employee documents exist in the live database.'} onRetry={reload}>
        <HRTable>
          <thead><tr><HRTh>Employee</HRTh><HRTh>Document</HRTh><HRTh>Type</HRTh><HRTh>Issued</HRTh><HRTh>Expires</HRTh><HRTh>Status</HRTh><HRTh>File</HRTh><HRTh>Actions</HRTh></tr></thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                <HRTd><p className="font-semibold text-gray-900 dark:text-gray-100">{row.employeeName}</p><p className="text-xs text-gray-400">{row.employeeCode || '-'}</p></HRTd>
                <HRTd><p className="font-medium text-gray-800 dark:text-gray-200">{row.name}</p><p className="max-w-44 truncate text-xs text-gray-400">{row.notes || ''}</p></HRTd>
                <HRTd>{row.documentType}</HRTd>
                <HRTd>{formatDate(row.issuedAt)}</HRTd>
                <HRTd>{formatDate(row.expiresAt)}</HRTd>
                <HRTd><HRStatus value={row.status} /></HRTd>
                <HRTd><a href={row.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline">Open <ExternalLink className="h-3.5 w-3.5" /></a></HRTd>
                <HRTd><div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Edit ${row.name}`} onClick={() => openEdit(row)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${row.name}`} className="text-red-500" onClick={() => void remove(row)}><Trash2 className="h-4 w-4" /></Button></div></HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Document' : 'Add Employee Document'} size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee"><select required disabled={Boolean(editing)} value={form.userId} onChange={event => setForm(current => ({ ...current, userId: event.target.value }))} className={hrInputClass}><option value="">Select employee</option>{employeesData.data.employees.map(employee => <option key={employee.id} value={employee.id}>{employee.name} {employee.employeeId ? `(${employee.employeeId})` : ''}</option>)}</select></HRField>
          <HRField label="Document name"><input required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Document type"><input required value={form.documentType} onChange={event => setForm(current => ({ ...current, documentType: event.target.value }))} className={hrInputClass} list="document-types" /><datalist id="document-types"><option value="Employment Contract" /><option value="Identity Proof" /><option value="Address Proof" /><option value="Education Certificate" /><option value="Salary Letter" /><option value="Experience Letter" /></datalist></HRField>
          <HRField label="Secure file URL"><input required type="url" value={form.fileUrl} onChange={event => setForm(current => ({ ...current, fileUrl: event.target.value }))} className={hrInputClass} /></HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Issued date"><input type="date" value={form.issuedAt} onChange={event => setForm(current => ({ ...current, issuedAt: event.target.value }))} className={hrInputClass} /></HRField>
            <HRField label="Expiry date"><input type="date" value={form.expiresAt} onChange={event => setForm(current => ({ ...current, expiresAt: event.target.value }))} className={hrInputClass} /></HRField>
          </div>
          <HRField label="Status"><select value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value }))} className={hrInputClass}><option value="ACTIVE">Active</option><option value="PENDING_REVIEW">Pending review</option><option value="EXPIRED">Expired</option></select></HRField>
          <HRField label="Notes"><textarea value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} className={hrTextareaClass} /></HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : 'Save Document'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
