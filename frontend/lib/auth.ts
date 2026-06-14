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

  // Check demo session first (works regardless of Supabase config)
  if (localStorage.getItem(DEMO_SESSION_KEY) === 'true') {
    return true
  }

  if (!hasSupabaseConfig()) {
    return false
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
  // Demo fallback credentials when Supabase auth fails or is misconfigured
  const DEMO_CREDENTIALS: Record<string, { email: string; password: string }> = {
    admin: { email: 'admin@adyapan.com', password: 'Admin@12345' },
    teamlead: { email: 'teambaaz@adyapan.com', password: '12345678' },
    hr: { email: 'hr@adyapan.com', password: '12345678' },
    teammember: { email: 'member@adyapan.com', password: '12345678' },
  }

  if (!hasSupabaseConfig()) {
    // Fallback demo mode
    const demo = DEMO_CREDENTIALS[role]
    if (demo && email === demo.email && password === demo.password) {
      setAuthRole(role)
      localStorage.setItem(DEMO_SESSION_KEY, 'true')
      return
    }
    throw new Error('Invalid credentials.')
  }

  // Try Supabase auth first
  try {
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (!error) {
      // Supabase auth succeeded — verify role from backend
      try {
        const response = await fetch(apiUrl(`/users/by-email?email=${encodeURIComponent(email)}`))
        const profile = await response.json()
        if (response.ok && profile.success && profile.user) {
          const actualRole = String(profile.user.role || '').toUpperCase()
          const normalized: LoginRole | null =
            actualRole === 'ADMIN' ? 'admin' :
            actualRole === 'TEAM_LEADER' ? 'teamlead' :
            actualRole === 'HR' ? 'hr' :
            (actualRole === 'SALES_MEMBER' || actualRole === 'TEAM_MEMBER') ? 'teammember' : null

          if (normalized && normalized === role) {
            saveDbUserProfile(profile, email)
            setAuthRole(role)
            return
          }
          await supabase.auth.signOut()
          if (normalized && normalized !== role) {
            throw new Error(`This account is ${normalized}, not ${role}.`)
          }
        }
      } catch (profileErr) {
        // Profile lookup failed — fall through to demo
        await supabase.auth.signOut()
      }
    }
  } catch {
    // Supabase connection failed — fall through to demo
  }

  // Fallback: try demo credentials
  const demo = DEMO_CREDENTIALS[role]
  if (demo && email === demo.email && password === demo.password) {
    setAuthRole(role)
    localStorage.setItem(DEMO_SESSION_KEY, 'true')
    return
  }

  throw new Error('Invalid email or password.')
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
