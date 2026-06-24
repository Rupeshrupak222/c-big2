import { createClient } from '@/lib/supabase/client'
import { saveProfile } from '@/lib/profile-store'
import { apiUrl } from '@/lib/api-base'

export type LoginRole = 'admin' | 'superadmin' | 'teamlead' | 'teammember' | 'hr' | 'tech' | 'tech_lead'

const ROLE_KEY = 'crm_login_role'
const USER_ID_KEY = 'crm_user_id'
const DEMO_SESSION_KEY = 'crm_demo_session'
export const AUTH_STATE_CHANGED = 'auth-state-changed'

type VerifiedAuth = {
  role: LoginRole
  user: any
}

// Cache verified auth for 14 minutes to avoid repeated network calls on page navigation
let _authCache: { data: VerifiedAuth; expiry: number } | null = null
const AUTH_CACHE_TTL = 14 * 60_000 // 14 minutes

// ── Inactivity session timeout (15 minutes) ──────────────────────────────────
const INACTIVITY_TIMEOUT_MS = 15 * 60_000 // 15 minutes
let _inactivityTimer: ReturnType<typeof setTimeout> | null = null

function resetInactivityTimer(): void {
  if (typeof window === 'undefined') return
  if (_inactivityTimer) clearTimeout(_inactivityTimer)
  _inactivityTimer = setTimeout(async () => {
    await logout()
    window.location.replace('/login?reason=idle')
  }, INACTIVITY_TIMEOUT_MS)
}

function startInactivityWatcher(): void {
  if (typeof window === 'undefined') return
  const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click']
  const handler = () => resetInactivityTimer()
  for (const event of events) window.addEventListener(event, handler, { passive: true })
  resetInactivityTimer()
}

let _inactivityWatcherStarted = false
export function ensureInactivityWatcher(): void {
  if (_inactivityWatcherStarted) return
  _inactivityWatcherStarted = true
  startInactivityWatcher()
}

// Deduplication: if a verification is already in-flight, reuse it
let _pendingVerification: Promise<VerifiedAuth | null> | null = null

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

  return Boolean(await getVerifiedAuth())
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

/** Instantly clear all local auth state without any network calls */
export function clearLocalSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(ROLE_KEY)
  localStorage.removeItem(USER_ID_KEY)
  localStorage.removeItem(DEMO_SESSION_KEY)
  _authCache = null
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
    avatarUrl: data.user.avatarUrl || '',
  })
}

function normalizeDbRole(value: unknown): LoginRole | null {
  const role = String(value || '').toUpperCase()
  if (role === 'SUPER_ADMIN') return 'superadmin'
  if (role === 'ADMIN') return 'admin'
  if (role === 'TEAM_LEADER') return 'teamlead'
  if (role === 'SALES_MEMBER' || role === 'TEAM_MEMBER') return 'teammember'
  if (role === 'HR') return 'hr'
  if (role === 'TECH_LEAD') return 'tech_lead'
  if (role === 'TECH') return 'tech'
  return null
}

async function fetchCurrentProfile(token: string): Promise<VerifiedAuth> {
  const response = await fetch(apiUrl('/auth/me'), {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  const profile = await response.json().catch(() => ({}))
  if (!response.ok || !profile.success || !profile.user) {
    throw new Error(profile.message || 'Your login is not authorized for this portal.')
  }

  const role = normalizeDbRole(profile.user.role)
  if (!role) throw new Error('This account is not allowed to use this portal.')
  return { role, user: profile.user }
}

export async function getVerifiedAuth(): Promise<VerifiedAuth | null> {
  if (typeof window === 'undefined' || !hasSupabaseConfig()) return null

  // Return cached result if still valid
  if (_authCache && Date.now() < _authCache.expiry) {
    return _authCache.data
  }

  // Deduplicate concurrent calls — reuse in-flight request
  if (_pendingVerification) return _pendingVerification

  _pendingVerification = (async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.getSession()
      const token = data.session?.access_token
      if (error || !token) {
        clearAuthRole()
        _authCache = null
        return null
      }

      const verified = await fetchCurrentProfile(token)
      saveDbUserProfile({ user: verified.user }, data.session?.user?.email || '')

      // If the user originally signed in via the Tech portal but their DB role is
      // TEAM_LEADER (e.g. Rupesh), preserve the tech_lead session role so they keep
      // leader access on the tech-team page across page reloads.
      const storedRole = localStorage.getItem(ROLE_KEY) as LoginRole | null
      const effectiveRole =
        verified.role === 'teamlead' && storedRole === 'tech_lead'
          ? 'tech_lead'
          : verified.role

      setAuthRole(effectiveRole)

      // Cache the result with the effective role
      const effectiveVerified = { ...verified, role: effectiveRole }
      _authCache = { data: effectiveVerified, expiry: Date.now() + AUTH_CACHE_TTL }

      // Ensure inactivity watcher is running
      ensureInactivityWatcher()
      return effectiveVerified
    } catch {
      clearAuthRole()
      _authCache = null
      return null
    } finally {
      _pendingVerification = null
    }
  })()

  return _pendingVerification
}

export async function syncCurrentUserProfile(): Promise<void> {
  await getVerifiedAuth()
}

/** Force a fresh /auth/me fetch, bypassing the 14-min cache. Use after profile data changes. */
export async function forceRefreshProfile(): Promise<void> {
  _authCache = null
  await getVerifiedAuth()
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const supabase = createClient()
  const { data, error } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (error || !token) throw new Error('Your login session has expired. Please sign in again.')

  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  if (init.body && !isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  return fetch(apiUrl(path), {
    ...init,
    headers,
    cache: init.cache || 'no-store',
  })
}

export async function signInWithPassword(email: string, password: string, role: LoginRole): Promise<void> {
  if (!hasSupabaseConfig()) {
    throw new Error('Supabase is not configured. Demo login has been disabled. Please configure Supabase Auth.')
  }

  const supabase = createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error || !data.session?.access_token) {
    throw new Error(error?.message || 'Unable to create a secure login session.')
  }

  const token = data.session.access_token

  // ── Fast path: decode role from the JWT app_metadata (no extra network call) ──
  // The JWT payload is base64url-encoded — safe to read client-side (it's not secret)
  let fastRole: LoginRole | null = null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    const metaRole = String(payload?.app_metadata?.role || '').toLowerCase()
    if (metaRole) {
      const mapped = normalizeDbRole(metaRole.toUpperCase())
      if (mapped) fastRole = mapped
    }
  } catch {
    // JWT decode failed — fall through to backend call
  }

  // If we couldn't get the role from JWT, fall back to backend call
  let verified: VerifiedAuth
  try {
    // Try to read role from Supabase user object first (already in memory, no extra call)
    const supaUser = data.session.user
    const appMetaRole = String(supaUser?.app_metadata?.role || '').toLowerCase()
    // A browser-decoded claim is never sufficient to establish an application role.
    // Keep the verified backend path mandatory at sign-in time.
    const mappedMeta: LoginRole | null = null

    if (mappedMeta) {
      // We have the role from Supabase metadata — build a minimal verified object
      // and sync the full profile from backend in the background
      verified = {
        role: mappedMeta,
        user: {
          id: supaUser.id,
          name: supaUser.user_metadata?.name || email.split('@')[0],
          email,
          role: appMetaRole.toUpperCase(),
        },
      }
      // Background sync — don't block login
      fetchCurrentProfile(token).then(full => {
        saveDbUserProfile({ user: full.user }, email)
        _authCache = { data: full, expiry: Date.now() + AUTH_CACHE_TTL }
      }).catch(() => {})
    } else {
      // No metadata role — must call backend (first login or metadata not set)
      verified = await fetchCurrentProfile(token)
      saveDbUserProfile({ user: verified.user }, email)
    }

    // Cache immediately so post-login redirect doesn't re-fetch
    _authCache = { data: verified, expiry: Date.now() + AUTH_CACHE_TTL }

    // Start inactivity watcher — auto-logout after 15 min idle
    ensureInactivityWatcher()
  } catch (err) {
    try { await supabase.auth.signOut() } catch {}
    throw err
  }

  const normalized = verified.role

  if (
    normalized !== role &&
    !(normalized === 'superadmin' && role === 'admin') &&
    !(normalized === 'tech_lead' && role === 'tech') &&
    !(normalized === 'teamlead' && role === 'tech')
  ) {
    await supabase.auth.signOut()
    const labels: Record<string, string> = {
      superadmin: 'Super Admin', admin: 'Admin', teamlead: 'Team Leader',
      hr: 'HR', tech: 'Tech Team', tech_lead: 'Tech Team Leader', teammember: 'Team Member',
    }
    throw new Error(
      `This account is registered as ${labels[normalized] ?? normalized} and cannot sign in as ${labels[role] ?? role}.`
    )
  }

  // When a TEAM_LEADER account signs in via the Tech portal, treat them as tech_lead
  // so the tech-team page grants full leader access.
  const effectiveRole = (normalized === 'teamlead' && role === 'tech') ? 'tech_lead' : verified.role
  setAuthRole(effectiveRole)
  // Cache immediately so post-login redirect doesn't re-fetch
  _authCache = { data: { ...verified, role: effectiveRole }, expiry: Date.now() + AUTH_CACHE_TTL }
}

export async function logout(): Promise<void> {
  if (typeof window === 'undefined') return

  // Clear local state immediately so UI reflects logout right away
  clearAuthRole()
  localStorage.removeItem(DEMO_SESSION_KEY)
  _authCache = null

  if (hasSupabaseConfig()) {
    // Fire-and-forget: don't block the redirect waiting for Supabase network call
    try {
      const supabase = createClient()
      supabase.auth.signOut().catch(() => {})
    } catch {
      // ignore — local state already cleared
    }
  }
}
