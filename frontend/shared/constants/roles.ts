export const ROLES = {
  ADMIN: 'admin',
  TEAM_LEAD: 'team_lead',
  SALES_MEMBER: 'sales_member',
  STUDENT: 'student',
} as const

export const ROLE_PERMISSIONS = {
  admin: ['*'],
  team_lead: ['leads:read', 'leads:write', 'sales:read', 'students:read', 'payments:read'],
  sales_member: ['leads:read', 'leads:write', 'sales:read', 'students:read'],
  student: ['courses:read'],
} as const
