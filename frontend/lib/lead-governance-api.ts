import { authFetch } from '@/lib/auth'

export type SlaStatus = 'OK' | 'AT_RISK' | 'BREACHED'

export interface CallResponseOption {
  key: string
  label: string
  badgeClass: string
  requiresCallback?: boolean
  requiresNote?: boolean
}

export const CALL_RESPONSE_OPTIONS: CallResponseOption[] = [
  { key: 'CALL_PICKED', label: 'Call Picked', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' },
  { key: 'NOT_PICKED', label: 'Not Picked', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' },
  { key: 'BUSY', label: 'Busy', badgeClass: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800' },
  { key: 'CALL_BACK_LATER', label: 'Call Back Later', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800', requiresCallback: true },
  { key: 'PAID', label: 'Paid', badgeClass: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-950/50 dark:text-green-300 dark:border-green-700' },
  { key: 'HOLD', label: 'Hold', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800', requiresNote: true },
  { key: 'WRONG_NUMBER', label: 'Wrong Number', badgeClass: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800' },
  { key: 'UNAVAILABLE', label: 'Unavailable', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' },
  { key: 'NOT_INTERESTED', label: 'Not Interested', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800' },
  { key: 'REPEAT_LEAD', label: 'Repeat Lead', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800' },
  { key: 'JUNK_LEAD', label: 'Junk Lead', badgeClass: 'bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700' },
  { key: 'FOLLOWUP', label: 'Followup', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800' },
  { key: 'INTERESTED', label: 'Interested', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800' },
]

export function getCallResponseMeta(value?: string | null): CallResponseOption | null {
  const cleaned = String(value || '').trim()
  if (!cleaned) return null
  const upperKey = cleaned.toUpperCase().replace(/[\s-]+/g, '_')
  return (
    CALL_RESPONSE_OPTIONS.find(o => o.key === upperKey) ||
    CALL_RESPONSE_OPTIONS.find(o => o.label.toLowerCase() === cleaned.toLowerCase()) ||
    null
  )
}

export async function recordLeadCallResponse(
  leadId: string,
  payload: { callResponse: string; note?: string; callbackScheduledAt?: string }
): Promise<{ success: boolean; lead: any; callback?: any; activities?: LeadActivityItem[] }> {
  return requestJson(`/leads/${encodeURIComponent(leadId)}/call-response`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export interface LeadActivityItem {
  id: string
  leadId: string
  type: string
  title: string
  description?: string | null
  actorId?: string | null
  actorName?: string | null
  actorRole?: string | null
  metadata?: Record<string, any> | null
  createdAt: string
}

export interface DuplicateLeadGroup {
  key: string
  matchValue: string
  count: number
  leads: Array<any>
}

export function getSlaBadgeConfig(slaStatus?: SlaStatus | string, slaReason?: string | null) {
  if (slaStatus === 'BREACHED') {
    return {
      label: slaReason || 'SLA Breached',
      className: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800',
    }
  }
  if (slaStatus === 'AT_RISK') {
    return {
      label: slaReason || 'SLA At Risk',
      className: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    }
  }
  return null
}

async function requestJson(path: string, init: RequestInit = {}) {
  const res = await authFetch(path, init)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Lead request failed')
  }
  return json
}

export async function fetchLeadActivities(leadId: string): Promise<{ lead: any; activities: LeadActivityItem[]; callbacks: any[] }> {
  const json = await requestJson(`/leads/${encodeURIComponent(leadId)}/activities`)
  return {
    lead: json.lead || null,
    activities: Array.isArray(json.activities) ? json.activities : [],
    callbacks: Array.isArray(json.callbacks) ? json.callbacks : [],
  }
}

export async function addLeadNoteActivity(
  leadId: string,
  payload: { note?: string; outcome?: string; nextStatus?: string }
): Promise<{ lead: any; activities: LeadActivityItem[] }> {
  const json = await requestJson(`/leads/${encodeURIComponent(leadId)}/activities`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return {
    lead: json.lead || null,
    activities: Array.isArray(json.activities) ? json.activities : [],
  }
}

export async function fetchDuplicateLeadGroups(): Promise<DuplicateLeadGroup[]> {
  const json = await requestJson('/leads/duplicates')
  return Array.isArray(json.groups) ? json.groups : []
}

export async function mergeDuplicateLeads(primaryLeadId: string, duplicateLeadIds: string[]): Promise<any> {
  return requestJson('/leads/merge', {
    method: 'POST',
    body: JSON.stringify({ primaryLeadId, duplicateLeadIds }),
  })
}
