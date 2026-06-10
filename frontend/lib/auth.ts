import { createClient } from '@/lib/supabase/client'

export type LoginRole = 'admin' | 'teamlead'

const ROLE_KEY = 'crm_login_role'

export async function isAuthenticated(): Promise<boolean> {
  if (typeof window === 'undefined') return false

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

export async function signInWithPassword(email: string, password: string, role: LoginRole): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    throw new Error(error.message)
  }

  localStorage.setItem(ROLE_KEY, role)
}

export async function logout(): Promise<void> {
  if (typeof window === 'undefined') return

  const supabase = createClient()
  await supabase.auth.signOut()
  localStorage.removeItem(ROLE_KEY)
}
