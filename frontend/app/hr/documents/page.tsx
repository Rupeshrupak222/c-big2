'use client'

import React, { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, ExternalLink, FileText, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  formatDate,
  hrInputClass,
  hrTextareaClass,
  initials,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Employee, EmployeeDocument } from '@/types/hr'

type DocumentsPayload = { success: boolean; documents: EmployeeDocument[] }
type EmployeesPayload = { success: boolean; employees: Employee[] }

const emptyForm = {
  userId: '',
  name: '',
  documentType: 'Employment Contract',
  fileUrl: '',
  issuedAt: '',
  expiresAt: '',
  status: 'ACTIVE',
  notes: '',
}

const DOC_TYPE_COLOR: Record<string, string> = {
  EDUCATION:    'bg-blue-50 text-blue-700',
  IDENTITY:     'bg-purple-50 text-purple-700',
  RESUME:       'bg-green-50 text-green-700',
  OFFER_LETTER: 'bg-orange-50 text-orange-700',
  OTHER:        'bg-gray-50 text-gray-600',
}

function docTypeColor(type: string) {
  return DOC_TYPE_COLOR[type] ?? DOC_TYPE_COLOR.OTHER
}

export default function DocumentsPage() {
  const { data, loading, error, reload } = useHrData<DocumentsPayload>('/documents', { success: true, documents: [] })
  const employeesData = useHrData<EmployeesPayload>('/employees', { success: true, employees: [] })

  const [query, setQuery]       = useState('')
  const [open, setOpen]         = useState(false)
  const [editing, setEditing]   = useState<EmployeeDocument | null>(null)
  const [form, setForm]         = useState(emptyForm)
  const [saving, setSaving]     = useState(false)
  const [formError, setFormError] = useState('')
  // which employee cards are expanded
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  // Group documents by userId
  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const docs = needle
      ? data.documents.filter(d =>
          [d.employeeName, d.employeeCode ?? '', d.name, d.documentType].some(v =>
            v.toLowerCase().includes(needle),
          ),
        )
      : data.documents

    const map = new Map<string, { employeeName: string; employeeCode: string | null; docs: EmployeeDocument[] }>()
    for (const doc of docs) {
      if (!map.has(doc.userId)) {
        map.set(doc.userId, { employeeName: doc.employeeName, employeeCode: doc.employeeCode, docs: [] })
      }
      map.get(doc.userId)!.docs.push(doc)
    }
    return Array.from(map.entries())
      .map(([userId, value]) => ({
        userId,
        ...value,
        docs: value.docs.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName))
  }, [data.documents, query])

  function toggleExpand(userId: string) {
    setExpanded(prev => {
      const next = new Set(prev)
      next.has(userId) ? next.delete(userId) : next.add(userId)
      return next
    })
  }

  function openCreate(userId = '') {
    setEditing(null)
    setForm({ ...emptyForm, userId })
    setFormError('')
    setOpen(true)
  }

  function openEdit(row: EmployeeDocument) {
    setEditing(row)
    setForm({
      userId:       row.userId,
      name:         row.name,
      documentType: row.documentType,
      fileUrl:      row.fileUrl,
      issuedAt:     row.issuedAt?.slice(0, 10) ?? '',
      expiresAt:    row.expiresAt?.slice(0, 10) ?? '',
      status:       row.status,
      notes:        row.notes ?? '',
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
        body:   jsonBody(form),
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
    if (!window.confirm(`Delete "${row.name}" for ${row.employeeName}?`)) return
    await hrApi(`/documents/${row.id}`, { method: 'DELETE' })
    await reload()
  }

  const isEmpty = grouped.length === 0

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader
        title="Documents"
        description="Employee documents grouped by person. Click a card to view and manage their files."
        actionLabel="Add Document"
        onAction={() => openCreate()}
        onRefresh={reload}
      />

      {/* Search */}
      <div className="relative rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900">
        <Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search employee, ID, document name or type…"
          className={`${hrInputClass} pl-9`}
        />
      </div>

      <HRDataState
        loading={loading || employeesData.loading}
        error={error || employeesData.error}
        empty={isEmpty}
        emptyLabel={data.documents.length ? 'No documents match your search.' : 'No employee documents exist yet.'}
        onRetry={reload}
      >
        <div className="space-y-3">
          {grouped.map(({ userId, employeeName, employeeCode, docs }) => {
            const isOpen = expanded.has(userId)
            return (
              <div
                key={userId}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
              >
                {/* Employee row — click to expand */}
                <button
                  type="button"
                  onClick={() => toggleExpand(userId)}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/50"
                >
                  <Avatar className="h-10 w-10 shrink-0">
                    <AvatarFallback className="bg-orange-50 text-sm font-bold text-orange-700">
                      {initials(employeeName)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-900 dark:text-gray-100">{employeeName}</p>
                    <p className="text-xs text-gray-400">{employeeCode ?? '—'}</p>
                  </div>

                  {/* doc count badge */}
                  <span className="flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-600">
                    <FileText className="h-3.5 w-3.5" />
                    {docs.length} doc{docs.length !== 1 ? 's' : ''}
                  </span>

                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 gap-1"
                    onClick={e => { e.stopPropagation(); openCreate(userId) }}
                    aria-label={`Add document for ${employeeName}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </Button>

                  {isOpen
                    ? <ChevronUp className="h-4 w-4 shrink-0 text-gray-400" />
                    : <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />}
                </button>

                {/* Expanded document list */}
                {isOpen && (
                  <div className="border-t border-gray-100 dark:border-gray-800">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800/60">
                          {['Document', 'Type', 'Issued', 'Expires', 'Status', 'File', ''].map(h => (
                            <th
                              key={h}
                              className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-400"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {docs.map(doc => (
                          <tr
                            key={doc.id}
                            className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40"
                          >
                            <td className="px-4 py-3">
                              <p className="font-medium text-gray-800 dark:text-gray-200">{doc.name}</p>
                              {doc.notes && <p className="max-w-[180px] truncate text-xs text-gray-400">{doc.notes}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${docTypeColor(doc.documentType)}`}>
                                {doc.documentType}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500">{formatDate(doc.issuedAt)}</td>
                            <td className="px-4 py-3 text-gray-500">{formatDate(doc.expiresAt)}</td>
                            <td className="px-4 py-3"><HRStatus value={doc.status} /></td>
                            <td className="px-4 py-3">
                              <a
                                href={doc.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
                              >
                                Open <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Edit ${doc.name}`}
                                  onClick={() => openEdit(doc)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Delete ${doc.name}`}
                                  className="text-red-500"
                                  onClick={() => void remove(doc)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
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
      </HRDataState>

      {/* Add / Edit Modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Document' : 'Add Employee Document'}
        size="md"
      >
        <form onSubmit={save} className="space-y-4">
          <HRField label="Employee">
            <select
              required
              disabled={Boolean(editing)}
              value={form.userId}
              onChange={e => setForm(c => ({ ...c, userId: e.target.value }))}
              className={hrInputClass}
            >
              <option value="">Select employee</option>
              {employeesData.data.employees.map(emp => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}{emp.employeeId ? ` (${emp.employeeId})` : ''}
                </option>
              ))}
            </select>
          </HRField>
          <HRField label="Document name">
            <input
              required
              value={form.name}
              onChange={e => setForm(c => ({ ...c, name: e.target.value }))}
              className={hrInputClass}
            />
          </HRField>
          <HRField label="Document type">
            <input
              required
              value={form.documentType}
              onChange={e => setForm(c => ({ ...c, documentType: e.target.value }))}
              className={hrInputClass}
              list="document-types"
            />
            <datalist id="document-types">
              <option value="EDUCATION" />
              <option value="IDENTITY" />
              <option value="RESUME" />
              <option value="OFFER_LETTER" />
              <option value="Employment Contract" />
            </datalist>
          </HRField>
          <HRField label="Secure file URL">
            <input
              required
              type="url"
              value={form.fileUrl}
              onChange={e => setForm(c => ({ ...c, fileUrl: e.target.value }))}
              className={hrInputClass}
            />
          </HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Issued date">
              <input
                type="date"
                value={form.issuedAt}
                onChange={e => setForm(c => ({ ...c, issuedAt: e.target.value }))}
                className={hrInputClass}
              />
            </HRField>
            <HRField label="Expiry date">
              <input
                type="date"
                value={form.expiresAt}
                onChange={e => setForm(c => ({ ...c, expiresAt: e.target.value }))}
                className={hrInputClass}
              />
            </HRField>
          </div>
          <HRField label="Status">
            <select
              value={form.status}
              onChange={e => setForm(c => ({ ...c, status: e.target.value }))}
              className={hrInputClass}
            >
              <option value="ACTIVE">Active</option>
              <option value="PENDING_REVIEW">Pending review</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </HRField>
          <HRField label="Notes">
            <textarea
              value={form.notes}
              onChange={e => setForm(c => ({ ...c, notes: e.target.value }))}
              className={hrTextareaClass}
            />
          </HRField>
          {formError && (
            <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">
              {saving ? 'Saving…' : 'Save Document'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
