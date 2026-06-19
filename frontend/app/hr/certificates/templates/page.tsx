'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Download, Eye, FileText, Search, Trash2, Upload } from 'lucide-react'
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
} from '@/components/hr/hr-ui'
import { authFetch, getVerifiedAuth } from '@/lib/auth'

const CERTIFICATE_TYPES = [
  'Internship Completion',
  'Course Completion',
  'Project Completion',
  'Best Performer',
]

type Template = {
  id: string
  templateName: string
  certificateType: string
  filePath: string
  active: boolean
  createdAt: string
}

type TemplatesPayload = {
  success: boolean
  templates: Template[]
}

const emptyPayload: TemplatesPayload = { success: true, templates: [] }

export default function CertificateTemplatesPage() {
  const [authorized, setAuthorized] = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const [data, setData] = useState(emptyPayload)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [open, setOpen] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [certificateType, setCertificateType] = useState(CERTIFICATE_TYPES[0])
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  async function reload() {
    setLoading(true)
    setError('')
    try {
      const response = await authFetch('/certificates/templates')
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.message || `Request failed with HTTP ${response.status}`)
      setData(payload as TemplatesPayload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load templates')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    async function checkAccess() {
      const verified = await getVerifiedAuth()
      if (!active) return
      const isAuthorized = verified?.role === 'hr' || verified?.role === 'superadmin' || verified?.role === 'admin'
      setAuthorized(isAuthorized)
      setAuthChecked(true)
      if (isAuthorized) void reload()
      else setLoading(false)
    }
    void checkAccess()
    return () => {
      active = false
    }
  }, [])

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return data.templates.filter(template => {
      const matchesType = typeFilter === 'ALL' || template.certificateType === typeFilter
      const matchesQuery = !needle || [
        template.templateName,
        template.certificateType,
        template.filePath,
      ].some(value => value.toLowerCase().includes(needle))
      return matchesType && matchesQuery
    })
  }, [data.templates, query, typeFilter])

  async function handleView(template: Template) {
    try {
      const response = await authFetch(`/certificates/templates/${encodeURIComponent(template.id)}/download`)
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.message || `Failed to load template with status ${response.status}`)
      }
      const blob = await response.blob()
      const fileURL = URL.createObjectURL(blob)
      window.open(fileURL, '_blank')
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to view template')
      console.error(err)
    }
  }

  async function handleDownload(template: Template) {
    try {
      const response = await authFetch(`/certificates/templates/${encodeURIComponent(template.id)}/download`)
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.message || `Failed to download template with status ${response.status}`)
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `${template.templateName.replace(/\s+/g, '_')}.pdf`)
      document.body.appendChild(link)
      link.click()
      link.parentNode?.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to download template')
      console.error(err)
    }
  }

  function openUpload() {
    setTemplateName('')
    setCertificateType(CERTIFICATE_TYPES[0])
    setFile(null)
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      if (!file) throw new Error('PDF file is required')
      const formData = new FormData()
      formData.set('templateName', templateName)
      formData.set('certificateType', certificateType)
      formData.set('active', 'true')
      formData.set('file', file)

      const response = await authFetch('/certificates/templates', {
        method: 'POST',
        body: formData,
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.message || 'Unable to upload template')

      setOpen(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to upload template')
    } finally {
      setSaving(false)
    }
  }

  async function activate(template: Template) {
    if (template.active) return
    const response = await authFetch(`/certificates/templates/${encodeURIComponent(template.id)}/activate`, {
      method: 'PATCH',
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(payload.message || 'Unable to activate template')
      return
    }
    await reload()
  }

  async function remove(template: Template) {
    if (!window.confirm(`Delete ${template.templateName}?`)) return
    const response = await authFetch(`/certificates/templates/${encodeURIComponent(template.id)}`, {
      method: 'DELETE',
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(payload.message || 'Unable to delete template')
      return
    }
    await reload()
  }

  if (!authChecked || loading) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Certificate Templates" description="Manage PDF templates used for certificate generation." />
        <HRDataState loading error="" empty={false}><div /></HRDataState>
      </div>
    )
  }

  if (!authorized) {
    return (
      <div className="space-y-6 p-4 sm:p-6">
        <HRPageHeader title="Certificate Templates" description="Manage PDF templates used for certificate generation." />
        <HRDataState loading={false} error="Only Super Admin can access certificate template management." empty={false}><div /></HRDataState>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader
        title="Certificate Templates"
        description="Upload and manage active PDF templates for each certificate type."
        actionLabel="Upload Template"
        onAction={openUpload}
        onRefresh={reload}
      />

      <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[1fr_240px] dark:border-gray-800 dark:bg-gray-900">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search by template name, type or file path"
            className={`${hrInputClass} pl-9`}
          />
        </div>
        <select value={typeFilter} onChange={event => setTypeFilter(event.target.value)} className={hrInputClass}>
          <option value="ALL">All certificate types</option>
          {CERTIFICATE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
        </select>
      </div>

      <HRDataState
        loading={false}
        error={error}
        empty={rows.length === 0}
        emptyLabel={data.templates.length ? 'No templates match the current filters.' : 'No templates uploaded yet.'}
        onRetry={reload}
      >
        <HRTable>
          <thead>
            <tr>
              <HRTh>Template</HRTh>
              <HRTh>Certificate Type</HRTh>
              <HRTh>Status</HRTh>
              <HRTh>Created</HRTh>
              <HRTh>Actions</HRTh>
            </tr>
          </thead>
          <tbody>
            {rows.map(template => (
              <tr key={template.id} className="border-t border-gray-100 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/40">
                <HRTd>
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-gray-100">{template.templateName}</p>
                      <p className="max-w-72 truncate text-xs text-gray-400">{template.id}</p>
                    </div>
                  </div>
                </HRTd>
                <HRTd>{template.certificateType}</HRTd>
                <HRTd><HRStatus value={template.active ? 'ACTIVE' : 'INACTIVE'} /></HRTd>
                <HRTd>{formatDate(template.createdAt)}</HRTd>
                <HRTd>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title="View PDF"
                      onClick={() => void handleView(template)}
                    >
                      <Eye className="h-4 w-4 text-gray-500" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Download PDF"
                      onClick={() => void handleDownload(template)}
                    >
                      <Download className="h-4 w-4 text-orange-500" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={template.active}
                      title={template.active ? "Active Template" : "Activate Template"}
                      onClick={() => void activate(template)}
                    >
                      <CheckCircle2 className={`h-4 w-4 ${template.active ? 'text-emerald-500' : ''}`} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete Template"
                      onClick={() => void remove(template)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </HRTd>
              </tr>
            ))}
          </tbody>
        </HRTable>
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title="Upload Certificate Template" size="md">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Template Name">
            <input
              required
              value={templateName}
              onChange={event => setTemplateName(event.target.value)}
              className={hrInputClass}
              placeholder="Example: Internship Template 2026"
            />
          </HRField>
          <HRField label="Certificate Type">
            <select value={certificateType} onChange={event => setCertificateType(event.target.value)} className={hrInputClass}>
              {CERTIFICATE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </HRField>
          <HRField label="PDF File">
            <input
              required
              type="file"
              accept="application/pdf,.pdf"
              onChange={event => setFile(event.target.files?.[0] || null)}
              className="block w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-orange-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-orange-700 hover:file:bg-orange-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
            />
          </HRField>

          <div className="rounded-xl border border-orange-100 bg-orange-50 p-3 text-sm text-orange-800 dark:border-orange-900/60 dark:bg-orange-950/30 dark:text-orange-200">
            Uploading a new active template automatically deactivates the previous active template for the same certificate type.
          </div>

          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">
              {saving ? (
                'Uploading...'
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Template
                </>
              )}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
