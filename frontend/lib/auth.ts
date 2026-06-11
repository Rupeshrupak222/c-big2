import { createClient } from '@/lib/supabase/client'

export type LoginRole = 'admin' | 'teamlead'

const ROLE_KEY = 'crm_login_role'
const DEMO_SESSION_KEY = 'crm_demo_session'
export const AUTH_STATE_CHANGED = 'auth-state-changed'
const DEMO_CREDENTIALS: Record<LoginRole, { email: string; password: string }> = {
  admin: { email: 'admin@adyapan.com', password: 'Admin@12345' },
  teamlead: { email: 'teambaaz@adyapan.com', password: '12345678' },
}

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

function setAuthRole(role: LoginRole): void {
  localStorage.setItem(ROLE_KEY, role)
  window.dispatchEvent(new CustomEvent(AUTH_STATE_CHANGED, { detail: { role } }))
}

function clearAuthRole(): void {
  localStorage.removeItem(ROLE_KEY)
  window.dispatchEvent(new CustomEvent(AUTH_STATE_CHANGED, { detail: { role: null } }))
}

export async function signInWithPassword(email: string, password: string, role: LoginRole): Promise<void> {
  if (!hasSupabaseConfig()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Supabase is not configured.')
    }

    const demo = DEMO_CREDENTIALS[role]
    if (email === demo.email && password === demo.password) {
      setAuthRole(role)
      localStorage.setItem(DEMO_SESSION_KEY, 'true')
      return
    }

    throw new Error('Invalid demo email or password.')
  }

  const supabase = createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    throw new Error(error.message)
  }

  setAuthRole(role)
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
