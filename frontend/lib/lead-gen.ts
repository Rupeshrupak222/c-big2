export interface LeadGenLikeRecord {
  role?: string | null
  email?: string | null
  employeeId?: string | null
  designation?: string | null
  specialization?: string | null
  department?: string | null
  company?: string | null
  teamName?: string | null
  isLeadGen?: boolean | null
}

/**
 * Determine whether an employee/user belongs to the Lead Generation team
 * strictly from role / department / team attributes (no hardcoded staff list).
 */
export function isLeadGenAccount(record?: LeadGenLikeRecord | null): boolean {
  if (!record) return false

  const role = String(record.role || '').trim().toUpperCase()
  if (role === 'LEAD_GEN_TEAM_LEADER' || role === 'LEAD_GEN_EMPLOYEE') return true
  if (
    role &&
    !['SALES_MEMBER', 'TEAM_LEADER', 'TEAM_MEMBER', 'EMPLOYEE', 'TEAMMEMBER', 'TEAMLEAD'].includes(role)
  ) {
    return typeof record.isLeadGen === 'boolean' ? record.isLeadGen : false
  }

  if (typeof record.isLeadGen === 'boolean') return record.isLeadGen

  const text = `${record.designation || ''} ${record.specialization || ''} ${record.department || ''} ${record.company || ''} ${record.teamName || ''}`.toLowerCase()
  return text.includes('lead gen')
}
