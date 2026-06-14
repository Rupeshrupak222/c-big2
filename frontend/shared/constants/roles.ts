export const ROLES = {
  ADMIN: 'admin',
  HR: 'hr',
  TEAM_LEAD: 'team_lead',
  SALES_MEMBER: 'sales_member',
  STUDENT: 'student',
} as const

export const ROLE_PERMISSIONS = {
  admin: ['*'],
  hr: ['employees:read', 'employees:write', 'attendance:write', 'leaves:write', 'payroll:write'],
  team_lead: ['leads:read', 'leads:write', 'sales:read', 'students:read', 'payments:read'],
  sales_member: ['leads:read', 'leads:write', 'sales:read', 'students:read'],
  student: ['courses:read'],
} as const
