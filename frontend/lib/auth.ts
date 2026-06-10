/**
 * Auth helpers — client-side only.
 * Always guard with typeof window check before calling.
 */

const KEY = 'crm_auth'

export function isAuthenticated(): boolean {
  if (typeof window === 'undefined') return false
  return !!localStorage.getItem(KEY)
}

export function getAuthRole(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(KEY)
}

export function setAuth(role: 'admin' | 'teamlead'): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(KEY, role)
}

export function logout(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(KEY)
}
