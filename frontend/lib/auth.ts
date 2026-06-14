import { createClient } from '@/lib/supabase/client'
import { saveProfile } from '@/lib/profile-store'
import { apiUrl } from '@/lib/api-base'

export type LoginRole = 'admin' | 'teamlead' | 'teammember' | 'hr'

const ROLE_KEY = 'crm_login_role'
const USER_ID_KEY = 'crm_user_id'
const DEMO_SESSION_KEY = 'crm_demo_session'
export const AUTH_STATE_CHANGED = 'auth-state-changed'

function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
}

export async function isAuthenticated(): Promise<boolean> {
  if (typeof window === 'undefined') return false

  if (!hasSupabaseConfig()) {
    return process.env.NODE_ENV !== 'production' && localStorage.getItem(DEMO_SESSION_KEY) === 'true'
  }

  try {
    const supabase = createClient()
    const { data, error } = await supabase.auth.getSession()
    return !error && !!data.session
  } catch {
    return false
  }
}

export function getAuthRole(): LoginRole | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(ROLE_KEY) as LoginRole | null
}

export function getAuthUserId(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(USER_ID_KEY)
}

function setAuthRole(role: LoginRole): void {
  localStorage.setItem(ROLE_KEY, role)
  window.dispatchEvent(new CustomEvent(AUTH_STATE_CHANGED, { detail: { role } }))
}

function clearAuthRole(): void {
  localStorage.removeItem(ROLE_KEY)
  localStorage.removeItem(USER_ID_KEY)
  window.dispatchEvent(new CustomEvent(AUTH_STATE_CHANGED, { detail: { role: null } }))
}

function saveDbUserProfile(data: any, fallbackEmail = ''): void {
  if (!data?.user?.id) return
  localStorage.setItem(USER_ID_KEY, data.user.id)
  saveProfile({
    name: data.user.name || '',
    email: data.user.email || fallbackEmail,
    phone: data.user.mobile || '',
    company: data.user.teamName || 'Assigned Team',
    employeeId: data.user.employeeId || '',
    designation: data.user.designation || data.user.specialization || '',
  })
}

async function rememberDbUser(email: string): Promise<void> {
  try {
    const response = await fetch(apiUrl(`/users/by-email?email=${encodeURIComponent(email)}`))
    const data = await response.json()
    if (response.ok && data.success && data.user?.id) {
      saveDbUserProfile(data, email)
    }
  } catch {
    localStorage.removeItem(USER_ID_KEY)
  }
}

export async function syncCurrentUserProfile(): Promise<void> {
  if (typeof window === 'undefined') return

  const userId = getAuthUserId()
  if (userId) {
    try {
      const response = await fetch(apiUrl(`/users/by-id?userId=${encodeURIComponent(userId)}`))
      const data = await response.json()
      if (response.ok && data.success) {
        saveDbUserProfile(data)
        return
      }
    } catch {
      // Fall back to session email below.
    }
  }

  if (!hasSupabaseConfig()) return

  try {
    const supabase = createClient()
    const { data } = await supabase.auth.getSession()
    const email = data.session?.user?.email
    if (email) await rememberDbUser(email)
  } catch {
    // Keep the current local profile if session lookup fails.
  }
}

export async function signInWithPassword(email: string, password: string, role: LoginRole): Promise<void> {
  if (!hasSupabaseConfig()) {
    // Demo mode disabled — require proper Supabase configuration.
    throw new Error('Supabase is not configured. Demo login has been disabled. Please configure Supabase Auth.')
  }

  const supabase = createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    throw new Error(error.message)
  }
  // Verify the database role because older Auth users do not have app_metadata.role.
  try {
    const response = await fetch(apiUrl(`/users/by-email?email=${encodeURIComponent(email)}`))
    const profile = await response.json()
    if (!response.ok || !profile.success || !profile.user) {
      await supabase.auth.signOut()
      throw new Error(profile.message || 'User profile not found')
    }

    const actualRole = String(profile.user.role || '').toUpperCase()
    const normalized: LoginRole | null =
      actualRole === 'ADMIN'
        ? 'admin'
        : actualRole === 'TEAM_LEADER'
          ? 'teamlead'
          : actualRole === 'SALES_MEMBER' || actualRole === 'TEAM_MEMBER'
            ? 'teammember'
            : actualRole === 'HR'
              ? 'hr'
              : null

    if (!normalized) {
      await supabase.auth.signOut()
      throw new Error('This account is not allowed to use this login.')
    }

    if (normalized !== role) {
      await supabase.auth.signOut()
      const readableActual = normalized === 'admin' ? 'Admin' : normalized === 'teamlead' ? 'Team Leader' : normalized === 'hr' ? 'HR' : 'Team Member'
      const readableRequested = role === 'admin' ? 'Admin' : role === 'teamlead' ? 'Team Leader' : role === 'hr' ? 'HR' : 'Team Member'
      throw new Error(`This account is registered as ${readableActual} and cannot sign in as ${readableRequested}.`)
    }

    saveDbUserProfile(profile, email)
    setAuthRole(role)
  } catch (err) {
    try { await supabase.auth.signOut() } catch {}
    throw err
  }
}

export async function logout(): Promise<void> {
  if (typeof window === 'undefined') return

  if (!hasSupabaseConfig()) {
    clearAuthRole()
    localStorage.removeItem(DEMO_SESSION_KEY)
    return
  }

  const supabase = createClient()
  await supabase.auth.signOut()
  clearAuthRole()
  localStorage.removeItem(DEMO_SESSION_KEY)
}
