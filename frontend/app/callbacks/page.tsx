'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Phone, Clock, CheckCircle2, AlertCircle, CalendarClock,
  Plus, RefreshCw, Search, ChevronDown, Trash2, Edit3, Bell, BellOff,
} from 'lucide-react'
import { authFetch, getAuthRole } from '@/lib/auth'

// ── Types ────────────────────────────────────────────────────────────────────

type CallbackStatus = 'PENDING' | 'DONE' | 'MISSED' | 'RESCHEDULED'

interface CallbackLead {
  id: string
  name: string
  mobile: string
  email?: string
  status?: string
  collegeName?: string
}

interface Callback {
  id: string
  leadId: string
  assignedToId: string
  scheduledAt: string
  note?: string
  status: CallbackStatus
  createdAt: string
  isOverdue?: boolean
  lead?: CallbackLead
  assignedTo?: { id: string; name: string; employeeId?: string }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

function formatDateTime(iso: string) {
  return `${formatDate(iso)} ${formatTime(iso)}`
}

function isOverdue(scheduledAt: string): boolean {
  return new Date(scheduledAt) < new Date()
}

function isActiveStatus(status: CallbackStatus): boolean {
  return status === 'PENDING' || status === 'RESCHEDULED'
}

function toLocalDateInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function toLocalTimeInput(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function toUtcIso(dateStr: string, timeStr: string): string {
  const parsed = new Date(`${dateStr}T${timeStr}:00`)
  if (isNaN(parsed.getTime())) throw new Error('Invalid date or time')
  return parsed.toISOString()
}

const STATUS_COLORS: Record<CallbackStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-700 border-amber-200',
  DONE: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  MISSED: 'bg-red-100 text-red-700 border-red-200',
  RESCHEDULED: 'bg-blue-100 text-blue-700 border-blue-200',
}

const STATUS_LABELS: Record<CallbackStatus, string> = {
  PENDING: 'Pending',
  DONE: 'Done',
  MISSED: 'Missed',
  RESCHEDULED: 'Rescheduled',
}

// ── Schedule Modal ────────────────────────────────────────────────────────────

function ScheduleModal({
  open,
  onClose,
  onSave,
  initial,
}: {
  open: boolean
  onClose: () => void
  onSave: (data: { leadId: string; scheduledAt: string; note: string }) => Promise<void>
  initial?: Partial<{ leadId: string; note: string }>
}) {
  const [leadId, setLeadId] = useState(initial?.leadId || '')
  const [leads, setLeads] = useState<CallbackLead[]>([])
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState(initial?.note || '')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  // Reset on open & load available leads for quick selection
  useEffect(() => {
    if (!open) return
    setLeadId(initial?.leadId || '')
    setNote(initial?.note || '')
    setErr('')
    const d = new Date(Date.now() + 60 * 60 * 1000)
    setDate(toLocalDateInput(d))
    setTime(toLocalTimeInput(d))

    const role = getAuthRole()
    const endpoints =
      role === 'admin' || role === 'superadmin' || role === 'manager'
        ? ['/admin/leads', '/lead-gen/leads']
        : role === 'teamlead'
        ? ['/team-leader/leads', '/lead-gen/leads']
        : ['/sales/my-leads', '/lead-gen/leads']

    ;(async () => {
      for (const ep of endpoints) {
        try {
          const res = await authFetch(ep)
          if (!res.ok) continue
          const data = await res.json()
          const list = Array.isArray(data) ? data : data.leads || data.myRecentLeads || []
          if (list.length > 0) {
            setLeads(list)
            if (!initial?.leadId) setLeadId(list[0].id)
            return
          }
        } catch { /* try next */ }
      }
    })()
  }, [open, initial?.leadId, initial?.note])

  async function handleSave() {
    if (!leadId.trim()) return setErr('Please select a lead or enter a Lead ID')
    if (!date || !time) return setErr('Date and time are required')
    setSaving(true)
    setErr('')
    try {
      await onSave({ leadId: leadId.trim(), scheduledAt: toUtcIso(date, time), note })
      onClose()
    } catch (e: any) {
      setErr(e.message || 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 w-full max-w-md mx-4 p-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-5 flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-orange-500" />
          Schedule Callback
        </h2>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Lead *</label>
            {leads.length > 0 ? (
              <select
                className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                value={leadId}
                onChange={e => setLeadId(e.target.value)}
              >
                {leads.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name} {l.mobile ? `(${l.mobile})` : ''} — {l.id}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                placeholder="Enter lead ID (e.g. lead-mock-01)"
                value={leadId}
                onChange={e => setLeadId(e.target.value)}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Date *</label>
              <input
                type="date"
                className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                value={date}
                onChange={e => setDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Time *</label>
              <input
                type="time"
                className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                value={time}
                onChange={e => setTime(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Note (optional)</label>
            <textarea
              rows={3}
              className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"
              placeholder="e.g. Interested in Data Science course, call after 5PM"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>

          {err && <p className="text-red-500 text-xs">{err}</p>}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Schedule'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Reschedule Modal ──────────────────────────────────────────────────────────

function RescheduleModal({
  open,
  cb,
  onClose,
  onSave,
}: {
  open: boolean
  cb: Callback | null
  onClose: () => void
  onSave: (id: string, data: { status: string; scheduledAt: string; note: string }) => Promise<void>
}) {
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    if (open && cb) {
      const d = new Date(Date.now() + 24 * 60 * 60 * 1000)
      setDate(toLocalDateInput(d))
      setTime(toLocalTimeInput(d))
      setNote(cb.note || '')
      setErr('')
    }
  }, [open, cb])

  async function handleSave() {
    if (!date || !time) return setErr('Date and time are required')
    setSaving(true)
    try {
      await onSave(cb!.id, { status: 'RESCHEDULED', scheduledAt: toUtcIso(date, time), note })
      onClose()
    } catch (e: any) {
      setErr(e.message || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  if (!open || !cb) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 w-full max-w-sm mx-4 p-6">
        <h2 className="text-base font-bold text-gray-900 dark:text-white mb-4">Reschedule Callback</h2>
        <p className="text-sm text-gray-500 mb-4">For: <span className="font-medium text-gray-700 dark:text-gray-300">{cb.lead?.name || cb.leadId}</span></p>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="text-xs font-semibold text-gray-500">Date</label>
            <input type="date" className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500">Time</label>
            <input type="time" className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400" value={time} onChange={e => setTime(e.target.value)} />
          </div>
        </div>
        <div className="mb-4">
          <label className="text-xs font-semibold text-gray-500">Note</label>
          <input className="mt-1 w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400" value={note} onChange={e => setNote(e.target.value)} />
        </div>
        {err && <p className="text-red-500 text-xs mb-3">{err}</p>}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold transition disabled:opacity-60">{saving ? 'Saving...' : 'Reschedule'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function CallbacksPage() {
  const router = useRouter()
  const [callbacks, setCallbacks] = useState<Callback[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [search, setSearch] = useState('')
  const [showSchedule, setShowSchedule] = useState(false)
  const [rescheduleTarget, setRescheduleTarget] = useState<Callback | null>(null)
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>('default')
  const notifRef = useRef<NodeJS.Timeout | null>(null)
  const firedRef = useRef<Set<string>>(new Set())

  // Request browser notification permission
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission)
    }
  }, [])

  async function requestNotifPermission() {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission()
      setNotifPermission(perm)
    }
  }

  // Fetch callbacks
  const fetchCallbacks = useCallback(async (filter?: string) => {
    setLoading(true)
    setError('')
    try {
      const f = filter || statusFilter
      const params = new URLSearchParams({ limit: '100' })
      if (f && f !== 'ALL') params.set('status', f)
      const res = await authFetch(`/callbacks?${params}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      const list: Callback[] = (data.callbacks || []).map((c: Callback) => ({
        ...c,
        isOverdue: isActiveStatus(c.status) && isOverdue(c.scheduledAt),
      }))
      setCallbacks(list)
    } catch (e: any) {
      setError(e.message || 'Failed to load callbacks')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => { fetchCallbacks() }, [fetchCallbacks])

  // Browser notification ticker — check every 60s
  useEffect(() => {
    if (notifPermission !== 'granted') return
    function checkDue() {
      const now = new Date()
      callbacks.forEach(cb => {
        if (!isActiveStatus(cb.status)) return
        const due = new Date(cb.scheduledAt)
        const diff = due.getTime() - now.getTime()
        // Fire when due is within 1 min from now
        if (diff >= -60000 && diff <= 60000 && !firedRef.current.has(cb.id)) {
          firedRef.current.add(cb.id)
          new Notification('📞 Callback Due Now!', {
            body: `${cb.lead?.name || 'Lead'} — ${cb.lead?.mobile || ''}\n${cb.note || ''}`,
            icon: '/newlogo.png',
            tag: cb.id,
          })
        }
      })
    }
    checkDue()
    notifRef.current = setInterval(checkDue, 60000)
    return () => { if (notifRef.current) clearInterval(notifRef.current) }
  }, [callbacks, notifPermission])

  async function handleMarkDone(id: string) {
    try {
      const res = await authFetch(`/callbacks/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'DONE' }),
      })
      if (!res.ok) throw new Error('Failed')
      setCallbacks(prev => prev.map(c => c.id === id ? { ...c, status: 'DONE', isOverdue: false } : c))
      window.dispatchEvent(new Event('callbacks-updated'))
    } catch { setError('Failed to mark done') }
  }

  async function handleMarkMissed(id: string) {
    try {
      const res = await authFetch(`/callbacks/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'MISSED' }),
      })
      if (!res.ok) throw new Error('Failed')
      setCallbacks(prev => prev.map(c => c.id === id ? { ...c, status: 'MISSED', isOverdue: false } : c))
      window.dispatchEvent(new Event('callbacks-updated'))
    } catch { setError('Failed') }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this callback reminder?')) return
    try {
      const res = await authFetch(`/callbacks/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed')
      setCallbacks(prev => prev.filter(c => c.id !== id))
      window.dispatchEvent(new Event('callbacks-updated'))
    } catch { setError('Failed to delete') }
  }

  async function handleSchedule(data: { leadId: string; scheduledAt: string; note: string }) {
    const res = await authFetch('/callbacks', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.message || 'Failed')
    window.dispatchEvent(new Event('callbacks-updated'))
    await fetchCallbacks()
  }

  async function handleReschedule(id: string, data: { status: string; scheduledAt: string; note: string }) {
    const res = await authFetch(`/callbacks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.message || 'Failed')
    window.dispatchEvent(new Event('callbacks-updated'))
    await fetchCallbacks()
  }

  // Filter + search
  const filtered = callbacks.filter(cb => {
    const q = search.toLowerCase()
    if (!q) return true
    return (
      cb.lead?.name?.toLowerCase().includes(q) ||
      cb.lead?.mobile?.includes(q) ||
      cb.note?.toLowerCase().includes(q) ||
      cb.leadId.toLowerCase().includes(q)
    )
  })

  const overdue = filtered.filter(c => isActiveStatus(c.status) && isOverdue(c.scheduledAt))
  const upcoming = filtered.filter(c => isActiveStatus(c.status) && !isOverdue(c.scheduledAt))
  const done = filtered.filter(c => c.status === 'DONE')
  const missed = filtered.filter(c => c.status === 'MISSED')
  const rescheduled = filtered.filter(c => c.status === 'RESCHEDULED')

  const stats = [
    { label: 'Overdue', value: overdue.length, color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/20', border: 'border-red-200 dark:border-red-800' },
    { label: 'Upcoming', value: upcoming.length, color: 'text-amber-600', bg: 'bg-amber-50 dark:bg-amber-900/20', border: 'border-amber-200 dark:border-amber-800' },
    { label: 'Done Today', value: done.length, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', border: 'border-emerald-200 dark:border-emerald-800' },
    { label: 'Missed', value: missed.length, color: 'text-gray-600', bg: 'bg-gray-50 dark:bg-gray-800', border: 'border-gray-200 dark:border-gray-700' },
  ]

  function CallbackRow({ cb }: { cb: Callback }) {
    const over = isActiveStatus(cb.status) && isOverdue(cb.scheduledAt)
    return (
      <div className={`flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-4 border-b border-gray-100 dark:border-gray-800 last:border-b-0 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors ${over ? 'bg-red-50/60 dark:bg-red-900/10' : ''}`}>
        {/* Left — pulse for overdue */}
        <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${over ? 'bg-red-100 dark:bg-red-900/40' : 'bg-orange-100 dark:bg-orange-900/30'}`}>
          {over
            ? <AlertCircle className="w-4 h-4 text-red-500" />
            : cb.status === 'DONE'
              ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              : <Phone className="w-4 h-4 text-orange-500" />
          }
        </div>

        {/* Middle — lead info */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-900 dark:text-white text-sm truncate">
              {cb.lead?.name || `Lead: ${cb.leadId.slice(0, 8)}…`}
            </span>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_COLORS[cb.status]}`}>
              {over ? '⚠ Overdue' : STATUS_LABELS[cb.status]}
            </span>
          </div>
          {cb.lead?.mobile && (
            <a href={`tel:${cb.lead.mobile}`} className="text-xs text-blue-600 hover:underline font-medium">
              📞 {cb.lead.mobile}
            </a>
          )}
          {cb.note && <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">{cb.note}</p>}
          {cb.lead?.collegeName && <p className="text-[10px] text-gray-400 mt-0.5">{cb.lead.collegeName}</p>}
        </div>

        {/* Right — time */}
        <div className="text-right flex-shrink-0">
          <p className={`text-xs font-semibold ${over ? 'text-red-500' : 'text-gray-700 dark:text-gray-300'}`}>
            {formatTime(cb.scheduledAt)}
          </p>
          <p className="text-[10px] text-gray-400">{formatDate(cb.scheduledAt)}</p>
        </div>

        {/* Actions */}
        {isActiveStatus(cb.status) && (
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={() => handleMarkDone(cb.id)}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition"
              title="Mark Done"
            >
              Done
            </button>
            <button
              onClick={() => { setRescheduleTarget(cb) }}
              className="px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-xs font-semibold transition"
              title="Reschedule"
            >
              Reschedule
            </button>
            <button
              onClick={() => handleMarkMissed(cb.id)}
              className="px-2 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-500 text-xs transition"
              title="Mark Missed"
            >
              Missed
            </button>
          </div>
        )}
        <button
          onClick={() => handleDelete(cb.id)}
          className="flex-shrink-0 p-1.5 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/30 text-gray-400 hover:text-red-500 transition"
          title="Delete"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    )
  }

  function Section({ title, items, icon: Icon, emptyMsg }: {
    title: string; items: Callback[]; icon: React.ElementType; emptyMsg: string
  }) {
    const [open, setOpen] = useState(true)
    if (statusFilter !== 'ALL' && items.length === 0) return null
    return (
      <div className="mb-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-sm">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition"
        >
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-gray-500" />
            <span className="font-semibold text-gray-800 dark:text-gray-200 text-sm">{title}</span>
            <span className="ml-1 text-xs font-bold text-gray-400 bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-0.5">{items.length}</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? '' : '-rotate-90'}`} />
        </button>
        {open && (
          items.length === 0
            ? <div className="px-5 py-6 text-center text-sm text-gray-400">{emptyMsg}</div>
            : items.map(cb => <CallbackRow key={cb.id} cb={cb} />)
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="max-w-4xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <CalendarClock className="w-6 h-6 text-orange-500" />
              Callback Scheduler
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">Follow-up reminders for your leads</p>
          </div>
          <div className="flex gap-2">
            {/* Notification permission */}
            <button
              onClick={requestNotifPermission}
              className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition ${
                notifPermission === 'granted'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-900/20 dark:border-emerald-700'
                  : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-orange-300'
              }`}
              title={notifPermission === 'granted' ? 'Browser notifications enabled' : 'Enable browser notifications'}
            >
              {notifPermission === 'granted' ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              {notifPermission === 'granted' ? 'Alerts On' : 'Enable Alerts'}
            </button>
            <button
              onClick={() => fetchCallbacks()}
              className="p-2 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowSchedule(true)}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold flex items-center gap-2 transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Schedule Callback
            </button>
          </div>
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {stats.map(s => (
            <div key={s.label} className={`rounded-2xl border p-4 ${s.bg} ${s.border}`}>
              <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs font-medium text-gray-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
              placeholder="Search by name, phone, note…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <select
            className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-orange-400"
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); fetchCallbacks(e.target.value) }}
          >
            <option value="ALL">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="DONE">Done</option>
            <option value="MISSED">Missed</option>
            <option value="RESCHEDULED">Rescheduled</option>
          </select>
        </div>

        {error && (
          <div className="mb-4 px-4 py-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-600 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <RefreshCw className="w-8 h-8 animate-spin mb-3 text-orange-400" />
            <p className="text-sm">Loading callbacks…</p>
          </div>
        ) : (
          <>
            {(statusFilter === 'ALL' || statusFilter === 'PENDING') && (
              <Section title="🔴 Overdue" items={overdue} icon={AlertCircle} emptyMsg="No overdue callbacks 🎉" />
            )}
            {(statusFilter === 'ALL' || statusFilter === 'PENDING') && (
              <Section title="⏰ Upcoming" items={upcoming} icon={Clock} emptyMsg="No upcoming callbacks scheduled" />
            )}
            {statusFilter === 'RESCHEDULED' && rescheduled.length > 0 && (
              <Section title="📅 Rescheduled" items={rescheduled} icon={CalendarClock} emptyMsg="" />
            )}
            {(statusFilter === 'ALL' || statusFilter === 'DONE') && done.length > 0 && (
              <Section title="✅ Completed" items={done} icon={CheckCircle2} emptyMsg="" />
            )}
            {(statusFilter === 'ALL' || statusFilter === 'MISSED') && missed.length > 0 && (
              <Section title="❌ Missed" items={missed} icon={AlertCircle} emptyMsg="" />
            )}
            {filtered.length === 0 && !loading && (
              <div className="text-center py-16 text-gray-400">
                <CalendarClock className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p className="text-base font-medium">No callbacks found</p>
                <p className="text-sm mt-1">Schedule your first callback to get started</p>
                <button
                  onClick={() => setShowSchedule(true)}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition"
                >
                  + Schedule Callback
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ScheduleModal open={showSchedule} onClose={() => setShowSchedule(false)} onSave={handleSchedule} />
      <RescheduleModal open={!!rescheduleTarget} cb={rescheduleTarget} onClose={() => setRescheduleTarget(null)} onSave={handleReschedule} />
    </div>
  )
}
