import { authFetch } from '@/lib/auth'

export type SlaStatus = 'OK' | 'AT_RISK' | 'BREACHED'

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
