'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { Clock, Loader2, MessageSquarePlus, PhoneCall, Sparkles } from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  fetchLeadActivities,
  addLeadNoteActivity,
  getSlaBadgeConfig,
  CALL_RESPONSE_OPTIONS,
  getCallResponseMeta,
  type LeadActivityItem,
} from '@/lib/lead-governance-api'

const STATUS_OPTIONS = ['', 'NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED', 'LOST']
const OUTCOME_OPTIONS = ['', ...CALL_RESPONSE_OPTIONS.map(o => o.label)]

export function LeadTimelineModal({
  leadId,
  leadName,
  open,
  onClose,
  onUpdated,
}: {
  leadId: string | null
  leadName?: string
  open: boolean
  onClose: () => void
  onUpdated?: () => void
}) {
  const [lead, setLead] = useState<any>(null)
  const [activities, setActivities] = useState<LeadActivityItem[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [note, setNote] = useState('')
  const [outcome, setOutcome] = useState('')
  const [nextStatus, setNextStatus] = useState('')

  const load = useCallback(async () => {
    if (!leadId || !open) return
    setLoading(true)
    setError('')
    try {
      const res = await fetchLeadActivities(leadId)
      setLead(res.lead)
      setActivities(res.activities)
    } catch (err: any) {
      setError(err?.message || 'Failed to load lead timeline')
    } finally {
      setLoading(false)
    }
  }, [leadId, open])

  useEffect(() => {
    void load()
  }, [load])

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault()
    if (!leadId || (!note.trim() && !nextStatus)) return
    setSaving(true)
    setError('')
    try {
      const res = await addLeadNoteActivity(leadId, {
        note: note.trim(),
        outcome,
        nextStatus,
      })
      setLead(res.lead)
      setActivities(res.activities)
      setNote('')
      setOutcome('')
      setNextStatus('')
      onUpdated?.()
    } catch (err: any) {
      setError(err?.message || 'Failed to add activity')
    } finally {
      setSaving(false)
    }
  }

  const slaBadge = getSlaBadgeConfig(lead?.slaStatus, lead?.slaReason)

  return (
    <Modal open={open} onClose={onClose} title={`Lead Timeline — ${lead?.name || leadName || 'Lead'}`} size="lg">
      <div className="max-h-[78vh] overflow-y-auto px-5 py-4 space-y-5">
        {lead && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 dark:bg-gray-800/70 px-4 py-3 text-xs">
            <div>
              <p className="font-semibold text-gray-900 dark:text-white text-sm">{lead.name} · {lead.mobile}</p>
              <p className="text-gray-500">
                Status: <strong>{lead.status}</strong> · Owner: <strong>{lead.assignedTo?.name || 'Unassigned'}</strong>
                {lead.callResponse ? ` · Response: ${getCallResponseMeta(lead.callResponse)?.label || lead.callResponse} (${lead.callAttempts ?? 0} calls)` : ''}
                {lead.courseInterested?.name ? ` · Course: ${lead.courseInterested.name}` : ''}
              </p>
            </div>
            {slaBadge && (
              <Badge className={`border text-[11px] ${slaBadge.className}`}>
                <Clock className="w-3 h-3 mr-1" />
                {slaBadge.label}
              </Badge>
            )}
          </div>
        )}

        <form onSubmit={handleSaveNote} className="rounded-xl border border-gray-200 dark:border-gray-800 p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
            <MessageSquarePlus className="w-3.5 h-3.5 text-orange-500" />
            Log Call / Follow-Up Activity
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-gray-500">Call Outcome</span>
              <select
                value={outcome}
                onChange={e => setOutcome(e.target.value)}
                className="h-9 w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 text-xs"
              >
                {OUTCOME_OPTIONS.map(o => <option key={o} value={o}>{o || '-- Select outcome --'}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-gray-500">Update Status (optional)</span>
              <select
                value={nextStatus}
                onChange={e => setNextStatus(e.target.value)}
                className="h-9 w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 text-xs"
              >
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s || '-- Keep current status --'}</option>)}
              </select>
            </label>
          </div>
          <textarea
            rows={2}
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Write summary of student conversation, batch preference, or next step..."
            className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs"
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={saving || (!note.trim() && !nextStatus)} className="bg-orange-500 hover:bg-orange-600 text-white text-xs">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <PhoneCall className="w-3.5 h-3.5 mr-1.5" />}
              Save Activity
            </Button>
          </div>
        </form>

        {error && <p className="text-xs text-red-600">{error}</p>}

        {loading ? (
          <div className="flex items-center justify-center py-8 text-xs text-gray-400">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading timeline...
          </div>
        ) : (
          <div className="space-y-3">
            {activities.map(act => (
              <div key={act.id} className="flex gap-3 border-l-2 border-orange-300 dark:border-orange-700 pl-3 py-1">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-gray-900 dark:text-white flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-orange-500" />
                      {act.title}
                    </span>
                    <span className="text-[10px] text-gray-400">
                      {new Date(act.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  </div>
                  {act.description && <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">{act.description}</p>}
                  {act.actorName && <p className="text-[10px] text-gray-400 mt-0.5">By {act.actorName}{act.actorRole ? ` (${act.actorRole})` : ''}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
