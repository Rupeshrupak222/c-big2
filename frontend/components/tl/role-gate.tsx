"use client"
import { getAuthRole } from '@/lib/auth'

/**
 * Renders TL-specific content when logged in as teamlead, otherwise renders admin content.
 */
export function RoleGate({ admin, teamLead }: { admin: React.ReactNode; teamLead: React.ReactNode }) {
  const role = getAuthRole()
  return <>{role === 'teamlead' ? teamLead : admin}</>
}
