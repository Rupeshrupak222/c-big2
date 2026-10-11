'use client'

import React, { useEffect, useMemo, useState } from 'react'
import {
  Building2, ChevronDown, ChevronUp, ExternalLink,
  FileText, Pencil, Plus, Search, Trash2, Upload,
  CheckCircle, Clock, XCircle, RefreshCw,
} from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState, HRField, HRPageHeader, HRStatus,
  formatDate, hrInputClass, hrTextareaClass, initials,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, EmployeeDocument } from '@/types/hr'

// ── Types ─────────────────────────────────────────────────────────────────────
type DocumentsPayload = { success: boolean; documents: EmployeeDocument[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

type CorporateFile = {
  id: string; title: string; description: string; fileUrl: string
  fileType: string; category: string; uploadedByName: string
  createdAt: string; updatedAt: string
}
type CorporateFilesPayload = { success: boolean; files: CorporateFile[] }

type EmployeeUpload = {
  id: string; employeeId: string; employeeName: string
  documentName: string; documentType: string; fileUrl: string
  fileType: string; status: string; notes: string
  uploadedAt: string; reviewedAt: string | null; reviewNote: string | null
}
type EmployeeUploadsPayload = { success: boolean; uploads: EmployeeUpload[] }

type Tab = 'employee-docs' | 'corporate-files' | 'employee-uploads'

// ── Constants ─────────────────────────────────────────────────────────────────
const emptyDocForm = {
  userId: '', name: '', documentType: 'Employment Contract',
  fileUrl: '', issuedAt: '', expiresAt: '', status: 'ACTIVE', notes: '',
}
const emptyCorporateForm = {
  title: '', description: '', fileUrl: '', fileType: '', category: 'General',
}
const DOC_TYPE_COLOR: Record<string, string> = {
  EDUCATION: 'bg-blue-50 text-blue-700',
  IDENTITY: 'bg-purple-50 text-purple-700',
  RESUME: 'bg-green-50 text-green-700',
  OFFER_LETTER: 'bg-orange-50 text-orange-700',
  OTHER: 'bg-gray-50 text-gray-600',
}
const UPLOAD_STATUS_ICON: Record<string, React.ReactNode> = {
  ACTIVE: <CheckCircle className="h-4 w-4 text-emerald-500" />,
  PENDING_REVIEW: <Clock className="h-4 w-4 text-amber-500" />,
  REJECTED: <XCircle className="h-4 w-4 text-red-500" />,
}
const CORPORATE_CATEGORIES = ['General', 'Policy', 'SOP', 'Compliance', 'HR', 'Finance', 'IT', 'Operations']

function docTypeColor(type: string) {
  return DOC_TYPE_COLOR[type] ?? DOC_TYPE_COLOR.OTHER
}

// ── Tab bar ───────────────────────────────────────────────────────────────────
function TabBar({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'employee-docs',    label: 'Employee Documents', icon: <FileText className="h-4 w-4" /> },
    { id: 'corporate-files',  label: 'Corporate Files',    icon: <Building2 className="h-4 w-4" /> },
    { id: 'employee-uploads', label: 'Employee Uploads',   icon: <Upload className="h-4 w-4" /> },
  ]
  return (
    <div className="flex gap-1 rounded-2xl border border-gray-200 bg-white p-1.5 dark:border-gray-800 dark:bg-gray-900">
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors
            ${active === t.id
              ? 'bg-orange-500 text-white shadow-sm'
              : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-gray-100'}`}
        >
          {t.icon}{t.label}
        </button>
      ))}
    </div>
  )
}

// ── Employee Documents tab (existing) ─────────────────────────────────────────
function EmployeeDocsTab({ employees }: { employees: Employee[] }) {
  const { data, loading, error, reload } = useHrData<DocumentsPayload>('/documents', { success: true, documents: [] })
  const safeDocuments = data?.documents ?? []
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeDocument | null>(null)
  const [form, setForm] = useState(emptyDocForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [empSearch, setEmpSearch] = useState('')

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase()
    if (!q) return employees
    return employees.filter(emp =>
      emp.name.toLowerCase().includes(q) ||
      (emp.employeeId ? emp.employeeId.toLowerCase().includes(q) : false)
    )
  }, [employees, empSearch])

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const docs = needle
      ? safeDocuments.filter(d =>
          [d.employeeName, d.employeeCode ?? '', d.name, d.documentType].some(v =>
            v.toLowerCase().includes(needle)))
      : safeDocuments
    const map = new Map<string, { employeeName: string; employeeCode: string | null; docs: EmployeeDocument[] }>()
    for (const doc of docs) {
      if (!map.has(doc.userId)) map.set(doc.userId, { employeeName: doc.employeeName, employeeCode: doc.employeeCode, docs: [] })
      map.get(doc.userId)!.docs.push(doc)
    }
    return Array.from(map.entries())
      .map(([userId, v]) => ({ userId, ...v, docs: v.docs.sort((a, b) => a.name.localeCompare(b.name)) }))
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName))
  }, [safeDocuments, query])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  useEffect(() => { setPage(1) }, [query])

  const paginatedGrouped = grouped.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function toggleExpand(id: string) {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }
  function openCreate(userId = '') {
    setEditing(null); setForm({ ...emptyDocForm, userId }); setFormError(''); setEmpSearch(''); setOpen(true)
  }
  function openEdit(row: EmployeeDocument) {
    setEditing(row)
    setForm({ userId: row.userId, name: row.name, documentType: row.documentType, fileUrl: row.fileUrl,
      issuedAt: row.issuedAt?.slice(0, 10) ?? '', expiresAt: row.expiresAt?.slice(0, 10) ?? '',
      status: row.status, notes: row.notes ?? '' })
    setFormError(''); setOpen(true)
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setFormError('')
    try {
      await hrApi(editing ? `/documents/${editing.id}` : '/documents', { method: editing ? 'PUT' : 'POST', body: jsonBody(form) })
      setOpen(false); await reload()
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Unable to save') }
    finally { setSaving(false) }
  }
  async function remove(row: EmployeeDocument) {
    if (!confirm(`Delete "${row.name}" for ${row.employeeName}?`)) return
    await hrApi(`/documents/${row.id}`, { method: 'DELETE' }); await reload()
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search employee, ID, document…"
            className={`${hrInputClass} pl-9`} />
        </div>
        <Button className="bg-orange-500 text-white hover:bg-orange-600 shrink-0" onClick={() => openCreate()}>
          <Plus className="mr-2 h-4 w-4" />Add Document
        </Button>
        <Button variant="outline" size="icon" onClick={reload} title="Refresh"><RefreshCw className="h-4 w-4" /></Button>
      </div>
      <HRDataState loading={loading} error={error} empty={grouped.length === 0}
        emptyLabel={safeDocuments.length ? 'No documents match your search.' : 'No employee documents yet.'} onRetry={reload}>
        <div className="space-y-3">
          {paginatedGrouped.map(({ userId, employeeName, employeeCode, docs }, index) => {
            const isOpen = expanded.has(userId)
            return (
              <div key={userId} className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
                <button type="button" onClick={() => toggleExpand(userId)}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/50">
                  <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-gray-400">{(page - 1) * PAGE_SIZE + index + 1}</span>
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-orange-50 text-sm font-bold text-orange-700">{initials(employeeName)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-gray-100">{employeeName}</p>
                    <p className="text-xs text-gray-400">{employeeCode ?? '—'}</p>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-600">
                    <FileText className="h-3.5 w-3.5" />{docs.length} doc{docs.length !== 1 ? 's' : ''}
                  </span>
                  <Button size="sm" variant="outline" className="shrink-0 gap-1"
                    onClick={e => { e.stopPropagation(); openCreate(userId) }}>
                    <Plus className="h-3.5 w-3.5" />Add
                  </Button>
                  {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" /> : <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />}
                </button>
                {isOpen && (
                  <div className="border-t border-gray-100 dark:border-gray-800 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800/60">
                          {['Document', 'Type', 'Issued', 'Expires', 'Status', 'File', ''].map(h => (
                            <th key={h} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-400">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {docs.map(doc => (
                          <tr key={doc.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                            <td className="px-4 py-3"><p className="font-medium text-gray-800 dark:text-gray-200">{doc.name}</p>
                              {doc.notes && <p className="max-w-[180px] truncate text-xs text-gray-400">{doc.notes}</p>}</td>
                            <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${docTypeColor(doc.documentType)}`}>{doc.documentType}</span></td>
                            <td className="px-4 py-3 text-gray-500">{formatDate(doc.issuedAt)}</td>
                            <td className="px-4 py-3 text-gray-500">{formatDate(doc.expiresAt)}</td>
                            <td className="px-4 py-3"><HRStatus value={doc.status} /></td>
                            <td className="px-4 py-3">
                              <a href={doc.fileUrl} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline">
                                Open <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1">
                                <Button variant="ghost" size="icon" onClick={() => openEdit(doc)}><Pencil className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="icon" className="text-red-500" onClick={() => void remove(doc)}><Trash2 className="h-4 w-4" /></Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {grouped.length > PAGE_SIZE && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, grouped.length)} of {grouped.length}</span>
            <div className="flex gap-1">
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 text-gray-700 font-medium">{page} / {Math.ceil(grouped.length / PAGE_SIZE)}</span>
              <button className="px-3 py-1.5 rounded-md border border-gray-200 disabled:opacity-50" disabled={page >= Math.ceil(grouped.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Document' : 'Add Employee Document'} size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee">
            {!editing && (
              <input
                type="text"
                value={empSearch}
                onChange={e => setEmpSearch(e.target.value)}
                placeholder="Search by name or ID..."
                className={`${hrInputClass} mb-2`}
              />
            )}
            <select required disabled={Boolean(editing)} value={form.userId}
              onChange={e => setForm(c => ({ ...c, userId: e.target.value }))} className={hrInputClass}>
              <option value="">Select employee</option>
              {filteredEmployees.map(emp => (
                <option key={emp.id} value={emp.id}>{emp.name}{emp.employeeId ? ` (${emp.employeeId})` : ''}</option>
              ))}
            </select>
            {!editing && empSearch && filteredEmployees.length === 0 && (
              <p className="mt-1 text-xs text-gray-400">No employees match “{empSearch}”.</p>
            )}
          </HRField>
          <HRField label="Document name">
            <input required value={form.name} onChange={e => setForm(c => ({ ...c, name: e.target.value }))} className={hrInputClass} />
          </HRField>
          <HRField label="Document type">
            <input required value={form.documentType} onChange={e => setForm(c => ({ ...c, documentType: e.target.value }))}
              className={hrInputClass} list="doc-types-list" />
            <datalist id="doc-types-list">
              {['EDUCATION','IDENTITY','RESUME','OFFER_LETTER','Employment Contract'].map(t => <option key={t} value={t} />)}
            </datalist>
          </HRField>
          <HRField label="File URL">
            <input required type="url" value={form.fileUrl} onChange={e => setForm(c => ({ ...c, fileUrl: e.target.value }))} className={hrInputClass} />
          </HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Issued date">
              <input type="date" value={form.issuedAt} onChange={e => setForm(c => ({ ...c, issuedAt: e.target.value }))} className={hrInputClass} />
            </HRField>
            <HRField label="Expiry date">
              <input type="date" value={form.expiresAt} onChange={e => setForm(c => ({ ...c, expiresAt: e.target.value }))} className={hrInputClass} />
            </HRField>
          </div>
          <HRField label="Status">
            <select value={form.status} onChange={e => setForm(c => ({ ...c, status: e.target.value }))} className={hrInputClass}>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_REVIEW">Pending review</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </HRField>
          <HRField label="Notes">
            <textarea value={form.notes} onChange={e => setForm(c => ({ ...c, notes: e.target.value }))} className={hrTextareaClass} />
          </HRField>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">
              {saving ? 'Saving…' : 'Save Document'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  )
}

// ── Corporate Files tab ───────────────────────────────────────────────────────
function CorporateFilesTab() {
  const { data, loading, error: rawError, reload } = useHrData<CorporateFilesPayload>('/corporate-files', { success: true, files: [] })
  const error = rawError?.includes('Route not found') ? 'Backend server needs to be restarted to load corporate files.' : rawError
  const safeFiles = data?.files ?? []
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<CorporateFile | null>(null)
  const [form, setForm] = useState(emptyCorporateForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return safeFiles
    return safeFiles.filter(f =>
      [f.title, f.description, f.category, f.uploadedByName].some(v => v.toLowerCase().includes(needle)))
  }, [safeFiles, query])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  useEffect(() => { setPage(1) }, [query])

  const paginatedFiltered = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openCreate() {
    setEditing(null); setForm(emptyCorporateForm); setFormError(''); setOpen(true)
  }
  function openEdit(file: CorporateFile) {
    setEditing(file)
    setForm({ title: file.title, description: file.description, fileUrl: file.fileUrl, fileType: file.fileType, category: file.category })
    setFormError(''); setOpen(true)
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setFormError('')
    try {
      await hrApi(editing ? `/corporate-files/${editing.id}` : '/corporate-files', {
        method: editing ? 'PUT' : 'POST', body: jsonBody(form) })
      setOpen(false); await reload()
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Unable to save') }
    finally { setSaving(false) }
  }
  async function remove(file: CorporateFile) {
    if (!confirm(`Delete "${file.title}"?`)) return
    await hrApi(`/corporate-files/${file.id}`, { method: 'DELETE' }); await reload()
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search title, category…"
            className={`${hrInputClass} pl-9`} />
        </div>
        <Button className="bg-orange-500 text-white hover:bg-orange-600 shrink-0" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />Add File
        </Button>
        <Button variant="outline" size="icon" onClick={reload} title="Refresh"><RefreshCw className="h-4 w-4" /></Button>
      </div>
      <HRDataState loading={loading} error={error} empty={filtered.length === 0}
        emptyLabel={safeFiles.length ? 'No files match your search.' : 'No corporate files yet. Add company policies, SOPs and more.'}
        onRetry={reload}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {paginatedFiltered.map(file => (
            <div key={file.id} className="group relative flex flex-col rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 hover:shadow-md hover:shadow-orange-500/5 transition-shadow">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50">
                  <Building2 className="h-5 w-5 text-orange-500" />
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">{file.category}</span>
              </div>
              <h3 className="mb-1 font-semibold text-gray-900 dark:text-gray-100 line-clamp-2">{file.title}</h3>
              {file.description && <p className="mb-3 text-xs text-gray-400 line-clamp-2">{file.description}</p>}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3 border-t border-gray-100 dark:border-gray-800">
                <span className="text-xs text-gray-400 truncate">{file.uploadedByName}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <a href={file.fileUrl} target="_blank" rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-orange-600 hover:bg-orange-50 transition-colors">
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(file)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-red-400" onClick={() => void remove(file)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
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
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Corporate File' : 'Add Corporate File'} size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Title"><input required value={form.title} onChange={e => setForm(c => ({ ...c, title: e.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Description"><textarea value={form.description} onChange={e => setForm(c => ({ ...c, description: e.target.value }))} className={hrTextareaClass} /></HRField>
          <HRField label="File URL"><input required type="url" value={form.fileUrl} onChange={e => setForm(c => ({ ...c, fileUrl: e.target.value }))} className={hrInputClass} /></HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="File type (e.g. PDF)"><input value={form.fileType} onChange={e => setForm(c => ({ ...c, fileType: e.target.value }))} className={hrInputClass} placeholder="PDF" /></HRField>
            <HRField label="Category">
              <select value={form.category} onChange={e => setForm(c => ({ ...c, category: e.target.value }))} className={hrInputClass}>
                {CORPORATE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </HRField>
          </div>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving…' : 'Save File'}</Button>
          </div>
        </form>
      </Modal>
    </>
  )
}

// ── Employee Uploads tab ──────────────────────────────────────────────────────
function EmployeeUploadsTab() {
  const { data, loading, error: rawError, reload } = useHrData<EmployeeUploadsPayload>('/employee-uploads', { success: true, uploads: [] })
  const error = rawError?.includes('Route not found') ? 'Backend server needs to be restarted to load employee uploads.' : rawError
  const safeUploads = data?.uploads ?? []
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewing, setReviewing] = useState<EmployeeUpload | null>(null)
  const [reviewForm, setReviewForm] = useState({ status: 'ACTIVE', reviewNote: '' })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return safeUploads.filter(u => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false
      if (!needle) return true
      return [u.employeeName, u.employeeId, u.documentName, u.documentType].some(v =>
        v.toLowerCase().includes(needle))
    })
  }, [safeUploads, query, statusFilter])

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 25

  useEffect(() => { setPage(1) }, [query, statusFilter])

  const paginatedFiltered = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openReview(upload: EmployeeUpload) {
    setReviewing(upload)
    setReviewForm({ status: upload.status === 'PENDING_REVIEW' ? 'ACTIVE' : upload.status, reviewNote: upload.reviewNote || '' })
    setFormError(''); setReviewOpen(true)
  }
  async function saveReview(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setFormError('')
    try {
      await hrApi(`/employee-uploads/${reviewing!.id}`, { method: 'PUT', body: jsonBody(reviewForm) })
      setReviewOpen(false); await reload()
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Unable to save review') }
    finally { setSaving(false) }
  }
  async function remove(upload: EmployeeUpload) {
    if (!confirm(`Delete "${upload.documentName}" uploaded by ${upload.employeeName}?`)) return
    await hrApi(`/employee-uploads/${upload.id}`, { method: 'DELETE' }); await reload()
  }

  const pendingCount = safeUploads.filter(u => u.status === 'PENDING_REVIEW').length

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search employee, document…"
            className={`${hrInputClass} pl-9`} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={`${hrInputClass} w-44`}>
          <option value="ALL">All statuses</option>
          <option value="PENDING_REVIEW">Pending review {pendingCount > 0 ? `(${pendingCount})` : ''}</option>
          <option value="ACTIVE">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <Button variant="outline" size="icon" onClick={reload} title="Refresh"><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {pendingCount > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <Clock className="h-4 w-4 text-amber-500 shrink-0" />
          <p className="text-sm text-amber-700 font-medium">{pendingCount} upload{pendingCount !== 1 ? 's' : ''} waiting for review</p>
          <Button size="sm" variant="outline" className="ml-auto text-amber-700 border-amber-300 hover:bg-amber-100"
            onClick={() => setStatusFilter('PENDING_REVIEW')}>Review now</Button>
        </div>
      )}
      <HRDataState loading={loading} error={error} empty={filtered.length === 0}
        emptyLabel={safeUploads.length ? 'No uploads match your filters.' : 'No employee uploads yet. Documents uploaded via the mobile app appear here.'}
        onRetry={reload}>
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/60">
                {['#', 'Employee', 'Document', 'Type', 'Uploaded', 'Status', 'File', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-400">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedFiltered.map((upload, index) => (
                <tr key={upload.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                  <td className="px-4 py-3 text-sm font-semibold tabular-nums text-gray-400">{(page - 1) * PAGE_SIZE + index + 1}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900 dark:text-gray-100">{upload.employeeName}</p>
                    <p className="text-xs text-gray-400">{upload.employeeId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 dark:text-gray-200">{upload.documentName}</p>
                    {upload.notes && <p className="max-w-[160px] truncate text-xs text-gray-400">{upload.notes}</p>}
                  </td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${docTypeColor(upload.documentType)}`}>{upload.documentType}</span></td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{new Date(upload.uploadedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {UPLOAD_STATUS_ICON[upload.status] ?? null}
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        {upload.status === 'PENDING_REVIEW' ? 'Pending' : upload.status === 'ACTIVE' ? 'Approved' : 'Rejected'}
                      </span>
                    </div>
                    {upload.reviewNote && <p className="max-w-[140px] truncate text-xs text-gray-400 mt-0.5">{upload.reviewNote}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <a href={upload.fileUrl} target="_blank" rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline">
                      Open <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" className="text-xs" onClick={() => openReview(upload)}>Review</Button>
                      <Button variant="ghost" size="icon" className="text-red-400" onClick={() => void remove(upload)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Review Upload" size="sm">
        {reviewing && (
          <form onSubmit={saveReview} className="space-y-4">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800 p-3 text-sm">
              <p className="font-semibold text-gray-800 dark:text-gray-200">{reviewing.documentName}</p>
              <p className="text-gray-500">{reviewing.employeeName} · {reviewing.documentType}</p>
            </div>
            <HRField label="Decision">
              <select value={reviewForm.status} onChange={e => setReviewForm(c => ({ ...c, status: e.target.value }))} className={hrInputClass}>
                <option value="ACTIVE">Approve</option>
                <option value="REJECTED">Reject</option>
                <option value="PENDING_REVIEW">Keep pending</option>
              </select>
            </HRField>
            <HRField label="Note (optional)">
              <textarea value={reviewForm.reviewNote} onChange={e => setReviewForm(c => ({ ...c, reviewNote: e.target.value }))} className={hrTextareaClass} placeholder="Add a review note…" />
            </HRField>
            {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReviewOpen(false)}>Cancel</Button>
              <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving…' : 'Save Review'}</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function DocumentsPage() {
  const [tab, setTab] = useState<Tab>('employee-docs')
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })

  const tabTitles: Record<Tab, string> = {
    'employee-docs':    'Employee documents grouped by person.',
    'corporate-files':  'Company-wide documents: policies, SOPs, and shared resources.',
    'employee-uploads': 'Documents uploaded by employees via the mobile app, pending HR review.',
  }

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <HRPageHeader
        title="Documents"
        description={tabTitles[tab]}
      />
      <TabBar active={tab} onChange={setTab} />
      {tab === 'employee-docs'    && <EmployeeDocsTab employees={employeesData.data.employees} />}
      {tab === 'corporate-files'  && <CorporateFilesTab />}
      {tab === 'employee-uploads' && <EmployeeUploadsTab />}
    </div>
  )
}
