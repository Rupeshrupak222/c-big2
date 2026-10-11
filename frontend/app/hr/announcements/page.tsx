'use client'

import React, { useEffect, useState } from 'react'
import { Bell, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/modal'
import {
  HRDataState,
  HRField,
  HRPageHeader,
  HRStatus,
  formatDate,
  hrInputClass,
  hrTextareaClass,
} from '@/components/hr/hr-ui'
import { hrApi, jsonBody } from '@/lib/hr-api'
import { useHrData } from '@/lib/use-hr-data'
import type { Announcement } from '@/types/hr'

type Payload = { success: boolean; announcements: Announcement[] }
const emptyForm = { title: '', content: '', priority: 'MEDIUM', audience: 'ALL', isPublished: true }

export default function AnnouncementsPage() {
  const { data, loading, error, reload } = useHrData<Payload>('/announcements', { success: true, announcements: [] })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 10
  useEffect(() => { setPage(1) }, [data.announcements.length])
  const paginatedAnnouncements = data.announcements.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormError('')
    setOpen(true)
  }

  function openEdit(row: Announcement) {
    setEditing(row)
    setForm({
      title: row.title,
      content: row.content,
      priority: row.priority,
      audience: row.audience,
      isPublished: row.isPublished,
    })
    setFormError('')
    setOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      await hrApi(editing ? `/announcements/${editing.id}` : '/announcements', {
        method: editing ? 'PUT' : 'POST',
        body: jsonBody(form),
      })
      setOpen(false)
      await reload()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save announcement')
    } finally {
      setSaving(false)
    }
  }

  async function remove(row: Announcement) {
    if (!window.confirm(`Delete announcement "${row.title}"?`)) return
    await hrApi(`/announcements/${row.id}`, { method: 'DELETE' })
    await reload()
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <HRPageHeader title="Announcements" description="Publish or draft internal notices for selected employee audiences." actionLabel="New Announcement" onAction={openCreate} onRefresh={reload} />

      <HRDataState loading={loading} error={error} empty={data.announcements.length === 0} emptyLabel="No announcements exist in the live database." onRetry={reload}>
        <div className="grid gap-4 lg:grid-cols-2">
          {paginatedAnnouncements.map(row => (
            <Card key={row.id} className="border-gray-200 bg-white shadow-sm hover:translate-y-0 dark:border-gray-800 dark:bg-gray-900">
              <CardHeader className="flex-row items-start gap-3 pb-3">
                <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${row.priority === 'URGENT' || row.priority === 'HIGH' ? 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-300' : 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300'}`}><Bell className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base text-gray-900 dark:text-gray-100">{row.title}</CardTitle>
                  <div className="mt-2 flex flex-wrap gap-2"><HRStatus value={row.priority} /><HRStatus value={row.isPublished ? 'PUBLISHED' : 'DRAFT'} /><span className="text-xs text-gray-400">{row.audience}</span></div>
                </div>
                <div className="flex"><Button variant="ghost" size="icon" aria-label={`Edit ${row.title}`} onClick={() => openEdit(row)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${row.title}`} className="text-red-500" onClick={() => void remove(row)}><Trash2 className="h-4 w-4" /></Button></div>
              </CardHeader>
              <CardContent>
                {(() => {
                  // Render HR Daily Report JSON as formatted summary
                  if (row.audience === 'HR_DAILY_REPORT' && row.content.startsWith('{')) {
                    try {
                      const parsed = JSON.parse(row.content)
                      const r = parsed.report || parsed
                      return (
                        <div className="text-sm space-y-1.5">
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="bg-blue-50 rounded-lg p-2 text-center"><p className="font-bold text-blue-700">{r.totalEmployees || '-'}</p><p className="text-blue-500 text-[10px]">Employees</p></div>
                            <div className="bg-green-50 rounded-lg p-2 text-center"><p className="font-bold text-green-700">{r.present || '-'}</p><p className="text-green-500 text-[10px]">Present</p></div>
                            <div className="bg-red-50 rounded-lg p-2 text-center"><p className="font-bold text-red-700">{r.absent || '-'}</p><p className="text-red-500 text-[10px]">Absent</p></div>
                          </div>
                          {r.newJoinersToday && Number(r.newJoinersToday) > 0 && <p className="text-xs text-orange-600 font-medium">🆕 {r.newJoinersToday} new joiner(s) today</p>}
                          {r.interviewsScheduled && Number(r.interviewsScheduled) > 0 && <p className="text-xs text-purple-600 font-medium">📋 {r.interviewsScheduled} interview(s) scheduled</p>}
                        </div>
                      )
                    } catch { /* fall through to default */ }
                  }
                  return <p className="whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">{row.content}</p>
                })()}
                <p className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-400 dark:border-gray-800">Created by {row.createdByName} · {formatDate(row.createdAt)}{row.publishedAt ? ` · Published ${formatDate(row.publishedAt)}` : ''}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        {data.announcements.length > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-gray-200 bg-white px-4 py-3 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-900">
            <span>Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, data.announcements.length)} of {data.announcements.length}</span>
            <div className="flex gap-1">
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50 dark:border-gray-700" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</button>
              <span className="px-3 py-1.5 font-medium text-gray-700 dark:text-gray-200">{page} / {Math.ceil(data.announcements.length / PAGE_SIZE)}</span>
              <button className="rounded-md border border-gray-200 px-3 py-1.5 disabled:opacity-50 dark:border-gray-700" disabled={page >= Math.ceil(data.announcements.length / PAGE_SIZE)} onClick={() => setPage(p => p + 1)}>Next</button>
            </div>
          </div>
        )}
      </HRDataState>

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit Announcement' : 'New Announcement'} size="lg">
        <form onSubmit={save} className="space-y-4">
          <HRField label="Title"><input required value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} className={hrInputClass} /></HRField>
          <HRField label="Content"><textarea required value={form.content} onChange={event => setForm(current => ({ ...current, content: event.target.value }))} className={`${hrTextareaClass} min-h-40`} /></HRField>
          <div className="grid gap-4 sm:grid-cols-2">
            <HRField label="Priority"><select value={form.priority} onChange={event => setForm(current => ({ ...current, priority: event.target.value }))} className={hrInputClass}><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select></HRField>
            <HRField label="Audience"><select value={form.audience} onChange={event => setForm(current => ({ ...current, audience: event.target.value }))} className={hrInputClass}><option value="ALL">All employees</option><option value="TEAM_LEADER">Team leaders</option><option value="SALES_MEMBER">Sales members</option></select></HRField>
          </div>
          <label className="flex items-center gap-2 rounded-xl bg-gray-50 p-3 text-sm font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-200"><input type="checkbox" checked={form.isPublished} onChange={event => setForm(current => ({ ...current, isPublished: event.target.checked }))} /> Publish immediately</label>
          {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={saving} className="bg-orange-500 text-white hover:bg-orange-600">{saving ? 'Saving...' : form.isPublished ? 'Publish Announcement' : 'Save Draft'}</Button></div>
        </form>
      </Modal>
    </div>
  )
}
