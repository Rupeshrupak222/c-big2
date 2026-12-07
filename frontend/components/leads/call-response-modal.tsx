'use client'

import React, { useEffect, useState } from 'react'
import { CalendarClock, Loader2, PhoneCall } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import {
  CALL_RESPONSE_OPTIONS,
  getCallResponseMeta,
  recordLeadCallResponse,
} from '@/lib/lead-governance-api'

interface CallResponseModalProps {
  lead: {
    id: string
    name: string
    mobile?: string
    callResponse?: string | null
    lastCallNote?: string | null
    callAttempts?: number
  } | null
  initialResponse?: string
  open: boolean
  onClose: () => void
  onSaved?: (updatedLead: any) => void
}

function defaultCallbackValues() {
  const dt = new Date(Date.now() + 2 * 60 * 60 * 1000)
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const d = String(dt.getDate()).padStart(2, '0')
  const hh = String(dt.getHours()).padStart(2, '0')
  const mm = String(dt.getMinutes()).padStart(2, '0')
  return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` }
}

export function CallResponseModal({
  lead,
  initialResponse,
  open,
  onClose,
  onSaved,
}: CallResponseModalProps) {
  const [selectedResponse, setSelectedResponse] = useState('')
  const [note, setNote] = useState('')
  const [callbackDate, setCallbackDate] = useState('')
  const [callbackTime, setCallbackTime] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !lead) return
    const pre = getCallResponseMeta(initialResponse || lead.callResponse)?.key || 'CALL_PICKED'
    setSelectedResponse(pre)
    setNote('')
    setError('')
    const def = defaultCallbackValues()
    setCallbackDate(def.date)
    setCallbackTime(def.time)
  }, [open, lead, initialResponse])

  const meta = getCallResponseMeta(selectedResponse)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!lead || !selectedResponse) return
    setError('')

    if (meta?.requiresNote && !note.trim()) {
      setError(`Please enter a short note / reason for marking "${meta.label}".`)
      return
    }

    let callbackScheduledAt: string | undefined
    if (meta?.requiresCallback) {
      if (!callbackDate || !callbackTime) {
        setError('Please select a callback Date and Time for "Call Back Later".')
        return
      }
      const parsed = new Date(`${callbackDate}T${callbackTime}:00`)
      if (Number.isNaN(parsed.getTime())) {
        setError('Please enter a valid callback Date and Time.')
        return
      }
      callbackScheduledAt = parsed.toISOString()
    }

    setSaving(true)
    try {
      const res = await recordLeadCallResponse(lead.id, {
        callResponse: selectedResponse,
        note: note.trim() || undefined,
        callbackScheduledAt,
      })
      if (selectedResponse === 'CALL_BACK_LATER') {
        window.dispatchEvent(new Event('callbacks-updated'))
      }
      onSaved?.(res.lead)
      onClose()
    } catch (err: any) {
      setError(err?.message || 'Failed to update call response')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Log Call Response — ${lead?.name || 'Lead'}`} size="md">
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {lead && (
          <div className="rounded-xl bg-gray-50 dark:bg-gray-800/70 px-4 py-3 text-xs space-y-0.5">
            <div className="font-semibold text-gray-900 dark:text-white">
              {lead.name} {lead.mobile ? `· ${lead.mobile}` : ''}
            </div>
            <div className="text-gray-500">
              Attempts so far: <strong>{lead.callAttempts ?? 0}</strong>
              {lead.lastCallNote ? ` · Last note: "${lead.lastCallNote}"` : ''}
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
            Select Call Response <span className="text-red-500">*</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CALL_RESPONSE_OPTIONS.map(opt => {
              const active = selectedResponse === opt.key
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedResponse(opt.key)}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-semibold text-left transition-all ${
                    active
                      ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                      : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700 hover:border-orange-300'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {meta?.requiresCallback && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 space-y-2.5">
            <div className="text-xs font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              Callback Date &amp; Time Required <span className="text-red-500">*</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-gray-600 dark:text-gray-400">Date</label>
                <input
                  type="date"
                  required
                  value={callbackDate}
                  onChange={e => setCallbackDate(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-gray-600 dark:text-gray-400">Time</label>
                <input
                  type="time"
                  required
                  value={callbackTime}
                  onChange={e => setCallbackTime(e.target.value)}
                  className="w-full mt-1 px-3 py-2 text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-1.5">
            Call Remark / Note {meta?.requiresNote ? <span className="text-red-500">* (Required for Hold)</span> : '(Optional)'}
          </label>
          <textarea
            rows={3}
            required={Boolean(meta?.requiresNote)}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder={
              meta?.requiresNote
                ? 'Enter hold reason (e.g. Waiting for parent approval, exam week, fee confirmation...)'
                : 'Add quick summary of student call or next step...'
            }
            className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs text-gray-900 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        {error && (
          <p className="text-xs font-semibold text-red-600">{error}</p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={saving}
            className="bg-orange-500 hover:bg-orange-600 text-white gap-1.5"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <PhoneCall className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : 'Save Response'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
