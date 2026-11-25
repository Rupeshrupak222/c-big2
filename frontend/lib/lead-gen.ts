export const LEAD_GEN_CODES = new Set([
  'ADP1212',
  'ADP0988',
  'ADP1639',
  'ADP1297',
  'ADP0929',
  'ADP1423',
  'ADP1537',
  'ADP1245',
  'ADP1555',
  'ADP1329',
  'ADP0921',
  'ADP1499',
])

export const LEAD_GEN_EMAILS = new Set([
  'hemantsingh7004@gmail.com',
  'aditya030904@gmail.com',
  'udapurenikhil150@gmail.com',
  'asad56230@gmail.com',
  'waradeharshal2004@gmail.com',
  'abhishekkatre50@gmail.com',
  'charulogade01@gmail.com',
  'krutikkongare@gmail.com',
  'yadavchetan051@gmail.com',
  'dreamboydebu07@gmail.com',
  'mantashakhan7279@gmail.com',
  'himanimotghare123@gmail.com',
])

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
 * without treating every company `ADP*` employee ID as Lead Gen.
 */
export function isLeadGenAccount(record?: LeadGenLikeRecord | null): boolean {
  if (!record) return false

  const role = String(record.role || '').trim().toUpperCase()
  if (role === 'LEAD_GEN_TEAM_LEADER' || role === 'LEAD_GEN_EMPLOYEE') return true
  if (
    role &&
    !['SALES_MEMBER', 'TEAM_LEADER', 'TEAM_MEMBER', 'EMPLOYEE', 'TEAMMEMBER', 'TEAMLEAD'].includes(role)
  ) {
    return false
  }

  if (typeof record.isLeadGen === 'boolean') return record.isLeadGen

  const email = String(record.email || '').trim().toLowerCase()
  if (email && LEAD_GEN_EMAILS.has(email)) return true

  const empId = String(record.employeeId || '').trim().toUpperCase()
  if (empId && LEAD_GEN_CODES.has(empId)) return true

  const text = `${record.designation || ''} ${record.specialization || ''} ${record.department || ''} ${record.company || ''} ${record.teamName || ''}`.toLowerCase()
  return text.includes('lead gen')
}
