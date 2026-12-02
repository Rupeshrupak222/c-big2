import { saveProfile } from '@/lib/profile-store'
import { apiUrl } from '@/lib/api-base'

export type LoginRole = 'admin' | 'superadmin' | 'teamlead' | 'teammember' | 'hr' | 'tech' | 'tech_lead' | 'operational_head' | 'manager'

const ROLE_KEY = 'crm_login_role'
const USER_ID_KEY = 'crm_user_id'
const SESSION_ID_KEY = 'crm_session_id'
const DEMO_SESSION_KEY = 'crm_demo_session'
export const AUTH_STATE_CHANGED = 'auth-state-changed'

type VerifiedAuth = {
  role: LoginRole
  user: any
}

// Cache verified auth for 5 minutes to avoid repeated network calls on page navigation
let _authCache: { data: VerifiedAuth; expiry: number } | null = null
const AUTH_CACHE_TTL = 5 * 60_000 // 5 minutes

// ── Inactivity session timeout (60 minutes) ──────────────────────────────────
const INACTIVITY_TIMEOUT_MS = 60 * 60_000 // 60 minutes
let _inactivityTimer: ReturnType<typeof setTimeout> | null = null

// ── Session heartbeat: checks if session is still valid every few seconds ────
let _heartbeatInterval: ReturnType<typeof setInterval> | null = null
const HEARTBEAT_INTERVAL_MS = 10_000 // Check every 10 seconds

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
  startSessionHeartbeat()
  startCrossTabListener()
}

function startSessionHeartbeat(): void {
  if (typeof window === 'undefined' || _heartbeatInterval) return
  _heartbeatInterval = setInterval(async () => {
    const sessionId = localStorage.getItem(SESSION_ID_KEY)
    const role = localStorage.getItem(ROLE_KEY)

    // If session ID or role was cleared (e.g. another tab logged in as different portal),
    // this tab should log out immediately
    if (!sessionId || !role) {
      if (_heartbeatInterval) clearInterval(_heartbeatInterval)
      _heartbeatInterval = null
      if (!role && !sessionId) {
        clearLocalSession()
        window.location.replace('/login?reason=other_device')
      }
      return
    }

    try {
      const token = localStorage.getItem('crm_access_token')
      if (!token) return

      const res = await fetch(apiUrl(`/auth/session-check?sessionId=${sessionId}`), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
      })

      if (res.status === 401) {
        // Only kick if the backend explicitly says the session was taken over
        // — not for generic 401s (expired token, network hiccup, etc.)
        const body = await res.json().catch(() => ({}))
        if (body?.message?.toLowerCase().includes('another device') || body?.message?.toLowerCase().includes('terminated')) {
          if (_heartbeatInterval) clearInterval(_heartbeatInterval)
          _heartbeatInterval = null
          clearLocalSession()
          window.location.replace('/login?reason=other_device')
        }
      }
    } catch {
      // Network error — ignore, try again next interval
    }
  }, HEARTBEAT_INTERVAL_MS)
}

// ── Cross-tab session detection ──────────────────────────────────────────────
function startCrossTabListener(): void {
  if (typeof window === 'undefined') return
  window.addEventListener('storage', (event) => {
    // If session ID or role was removed by another tab, force logout
    if (
      (event.key === SESSION_ID_KEY || event.key === ROLE_KEY) &&
      event.newValue === null &&
      event.oldValue !== null
    ) {
      if (_heartbeatInterval) clearInterval(_heartbeatInterval)
      _heartbeatInterval = null
      _authCache = null
      window.location.replace('/login?reason=other_device')
    }
  })
}

// Deduplication: if a verification is already in-flight, reuse it
let _pendingVerification: Promise<VerifiedAuth | null> | null = null

export async function isAuthenticated(): Promise<boolean> {
  if (typeof window === 'undefined') return false
  return Boolean(localStorage.getItem('crm_access_token'))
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

export function clearLocalSession(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(ROLE_KEY)
  localStorage.removeItem(USER_ID_KEY)
  localStorage.removeItem(SESSION_ID_KEY)
  localStorage.removeItem(DEMO_SESSION_KEY)
  localStorage.removeItem('crm_access_token')
  localStorage.removeItem('crm_profile_admin')
  localStorage.removeItem('crm_profile_teamlead')
  localStorage.removeItem('crm_profile_tech')
  localStorage.removeItem('crm_profile_manager')
  document.cookie = 'crm_access_token=; path=/; max-age=0'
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
    internCode: data.user.internCode || data.internCode || null,
    isTemporary: Boolean(data.user.isTemporary || data.isTemporary),
    designation: data.user.designation || data.user.specialization || '',
    department: data.user.department || '',
    isLeadGen: typeof data.user.isLeadGen === 'boolean' ? data.user.isLeadGen : undefined,
    avatarUrl: data.user.avatarUrl || '',
  })
}

function normalizeDbRole(value: unknown): LoginRole | null {
  const role = String(value || '').toUpperCase()
  if (role === 'SUPER_ADMIN') return 'superadmin'
  if (role === 'ADMIN') return 'admin'
  if (role === 'TEAM_LEADER' || role === 'LEAD_GEN_TEAM_LEADER') return 'teamlead'
  if (role === 'SALES_MEMBER' || role === 'TEAM_MEMBER') return 'teammember'
  if (role === 'HR') return 'hr'
  if (role === 'TECH_LEAD') return 'tech_lead'
  if (role === 'TECH') return 'tech'
  if (role === 'OPERATIONAL_HEAD') return 'operational_head'
  if (role === 'MANAGER') return 'manager'
  return null
}

async function fetchCurrentProfile(token: string, force = false): Promise<VerifiedAuth> {
  const sessionId = typeof window !== 'undefined' ? localStorage.getItem(SESSION_ID_KEY) || '' : ''
  const headers: Record<string, string> = { Authorization: `Bearer ${token}` }

  let urlPath = '/auth/me'
  const params = new URLSearchParams()
  if (force) params.append('force', 'true')
  if (sessionId) params.append('sessionId', sessionId)
  const queryString = params.toString()
  const url = apiUrl(queryString ? `${urlPath}?${queryString}` : urlPath)

  const response = await fetch(url, {
    headers,
    cache: 'no-store',
  })
  const profile = await response.json().catch(() => ({}))

  // Active session on another device
  if (response.status === 409 && profile.code === 'ACTIVE_SESSION_EXISTS') {
    const err = new Error(profile.message || 'Active session detected on another device.')
      ; (err as any).code = 'ACTIVE_SESSION_EXISTS'
    throw err
  }

  if (response.status === 401 && profile.message?.includes('another device')) {
    clearLocalSession()
    if (typeof window !== 'undefined') {
      window.location.replace('/login?reason=other_device')
    }
    throw new Error('Session ended: logged in from another device.')
  }

  if (!response.ok || !profile.success || !profile.user) {
    throw new Error(profile.message || 'Your login is not authorized for this portal.')
  }

  // Store new session ID if backend returned one (first login)
  if (profile.sessionId && typeof window !== 'undefined') {
    localStorage.setItem(SESSION_ID_KEY, profile.sessionId)
  }

  const role = normalizeDbRole(profile.user.role)
  if (!role) throw new Error('This account is not allowed to use this portal.')
  return { role, user: profile.user }
}

export async function getVerifiedAuth(): Promise<VerifiedAuth | null> {
  if (typeof window === 'undefined') return null

  // Return cached result if still valid
  if (_authCache && Date.now() < _authCache.expiry) {
    return _authCache.data
  }

  // Deduplicate concurrent calls — reuse in-flight request
  if (_pendingVerification) return _pendingVerification

  _pendingVerification = (async () => {
    try {
      const token = localStorage.getItem('crm_access_token')
      if (!token) {
        clearAuthRole()
        _authCache = null
        return null
      }

      const verified = await fetchCurrentProfile(token)
      saveDbUserProfile({ user: verified.user }, verified.user.email || '')

      const storedRole = localStorage.getItem(ROLE_KEY) as LoginRole | null
      const effectiveRole =
        verified.role === 'teamlead' && storedRole === 'tech_lead'
          ? 'tech_lead'
          : verified.role === 'manager' && storedRole === 'teamlead'
          ? 'teamlead'
          : verified.role === 'teamlead' && storedRole === 'manager'
          ? 'manager'
          : verified.role

      setAuthRole(effectiveRole)

      const effectiveVerified = { ...verified, role: effectiveRole }
      _authCache = { data: effectiveVerified, expiry: Date.now() + AUTH_CACHE_TTL }

      ensureInactivityWatcher()
      return effectiveVerified
    } catch (err: any) {
      if (err?.code === 'ACTIVE_SESSION_EXISTS') {
        clearLocalSession()
        if (typeof window !== 'undefined') {
          window.location.replace('/login')
        }
        return null
      }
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

export async function forceRefreshProfile(): Promise<void> {
  _authCache = null
  await getVerifiedAuth()
}

/**
 * Force login — clears previous session on other device and creates new session.
 */
export async function forceSignIn(email: string, password: string, role: LoginRole): Promise<{ mustChangePassword?: boolean; isTemporary?: boolean; internCode?: string; tempPassword?: string; user?: any }> {
  clearLocalSession()
  _inactivityWatcherStarted = false
  if (_heartbeatInterval) { clearInterval(_heartbeatInterval); _heartbeatInterval = null }
  if (_inactivityTimer) { clearTimeout(_inactivityTimer); _inactivityTimer = null }

  const response = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.success || !data.token) {
    throw new Error(data.message || 'Unable to create a secure login session.')
  }

  const token = data.token
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:'
  localStorage.setItem('crm_access_token', token)
  document.cookie = `crm_access_token=${token}; path=/; max-age=86400; SameSite=Strict${isHttps ? '; Secure' : ''}`
  if (data.sessionId) {
    localStorage.setItem(SESSION_ID_KEY, data.sessionId)
  }

  let verified: VerifiedAuth
  try {
    verified = await fetchCurrentProfile(token, true) // force=true
    _authCache = { data: verified, expiry: Date.now() + AUTH_CACHE_TTL }
    ensureInactivityWatcher()
  } catch (err) {
    localStorage.removeItem('crm_access_token')
    throw err
  }

  const normalized = verified.role
  if (
    normalized !== role &&
    !(normalized === 'admin') &&
    !(normalized === 'superadmin') &&
    !(normalized === 'tech_lead' && role === 'tech') &&
    !(normalized === 'teamlead' && role === 'tech') &&
    !(normalized === 'teamlead' && role === 'manager') &&
    !(normalized === 'manager' && role === 'teamlead') &&
    !(normalized === 'manager' && role === 'manager')
  ) {
    localStorage.removeItem('crm_access_token')
    throw new Error('Role mismatch.')
  }

  const effectiveRole = (normalized === 'teamlead' && role === 'tech') ? 'tech_lead'
    : (normalized === 'manager' && role === 'teamlead') ? 'teamlead'
    : (normalized === 'teamlead' && role === 'manager') ? 'manager'
    : verified.role
  setAuthRole(effectiveRole)
  saveDbUserProfile({ user: verified.user }, email)
  _authCache = { data: { ...verified, role: effectiveRole }, expiry: Date.now() + AUTH_CACHE_TTL }
  return {
    mustChangePassword: Boolean(data.mustChangePassword || verified.user?.mustChangePassword),
    isTemporary: Boolean(data.isTemporary || verified.user?.isTemporary),
    internCode: data.internCode || verified.user?.internCode || null,
    tempPassword: password,
    user: verified.user,
  }
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem('crm_access_token')
  if (!token) throw new Error('Your login session has expired. Please sign in again.')

  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${token}`)
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
  if (init.body && !isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const sessionId = localStorage.getItem(SESSION_ID_KEY)
  let finalPath = path
  if (sessionId) {
    const delimiter = path.includes('?') ? '&' : '?'
    finalPath = `${path}${delimiter}sessionId=${sessionId}`
  }

  const response = await fetch(apiUrl(finalPath), {
    ...init,
    headers,
    cache: init.cache || 'no-store',
  })

  // If session was invalidated (another device logged in), force logout
  if (response.status === 401) {
    const clone = response.clone()
    const body = await clone.json().catch(() => ({}))
    if (body.message?.includes('another device')) {
      clearLocalSession()
      window.location.replace('/login?reason=other_device')
    }
  }

  return response
}

export async function signInWithPassword(email: string, password: string, role: LoginRole): Promise<{ mustChangePassword?: boolean; isTemporary?: boolean; internCode?: string; tempPassword?: string; user?: any }> {
  clearLocalSession()
  _inactivityWatcherStarted = false
  if (_heartbeatInterval) { clearInterval(_heartbeatInterval); _heartbeatInterval = null }
  if (_inactivityTimer) { clearTimeout(_inactivityTimer); _inactivityTimer = null }

  const response = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.success || !data.token) {
    throw new Error(data.message || 'Unable to create a secure login session.')
  }

  const token = data.token
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:'
  localStorage.setItem('crm_access_token', token)
  document.cookie = `crm_access_token=${token}; path=/; max-age=86400; SameSite=Strict${isHttps ? '; Secure' : ''}`
  if (data.sessionId) {
    localStorage.setItem(SESSION_ID_KEY, data.sessionId)
  }

  let verified: VerifiedAuth
  try {
    verified = await fetchCurrentProfile(token)
    _authCache = { data: verified, expiry: Date.now() + AUTH_CACHE_TTL }
    ensureInactivityWatcher()
  } catch (err) {
    localStorage.removeItem('crm_access_token')
    throw err
  }

  const normalized = verified.role

  if (
    normalized !== role &&
    !(normalized === 'admin') &&
    !(normalized === 'superadmin') &&
    !(normalized === 'tech_lead' && role === 'tech') &&
    !(normalized === 'teamlead' && role === 'tech') &&
    !(normalized === 'teamlead' && role === 'manager') &&
    !(normalized === 'manager' && role === 'teamlead') &&
    !(normalized === 'manager' && role === 'manager')
  ) {
    localStorage.removeItem('crm_access_token')
    const labels: Record<string, string> = {
      superadmin: 'Super Admin', admin: 'Admin', teamlead: 'Team Leader',
      hr: 'HR', tech: 'Tech Team', tech_lead: 'Tech Team Leader', teammember: 'Team Member',
      operational_head: 'Operational Head', manager: 'Manager',
    }
    throw new Error(
      `This account is registered as ${labels[normalized] ?? normalized} and cannot sign in as ${labels[role] ?? role}.`
    )
  }

  const effectiveRole = (normalized === 'teamlead' && role === 'tech') ? 'tech_lead'
    : (normalized === 'manager' && role === 'teamlead') ? 'teamlead'
    : (normalized === 'teamlead' && role === 'manager') ? 'manager'
    : verified.role

  // If a team leader is trying to login as manager, verify they actually manage teams
  if (normalized === 'teamlead' && role === 'manager') {
    try {
      const checkRes = await fetch(apiUrl('/manager/dashboard'), {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      })
      if (!checkRes.ok) {
        localStorage.removeItem('crm_access_token')
        throw new Error('Your account is not assigned as a manager to any team. Contact admin to assign manager access.')
      }
    } catch (err: any) {
      if (err.message?.includes('not assigned')) throw err
      // Network error — allow through, backend will block if needed
    }
  }

  setAuthRole(effectiveRole)
  saveDbUserProfile({ user: verified.user }, email)
  _authCache = { data: { ...verified, role: effectiveRole }, expiry: Date.now() + AUTH_CACHE_TTL }
  return {
    mustChangePassword: Boolean(data.mustChangePassword || verified.user?.mustChangePassword),
    isTemporary: Boolean(data.isTemporary || verified.user?.isTemporary),
    internCode: data.internCode || verified.user?.internCode || null,
    tempPassword: password,
    user: verified.user,
  }
}

export async function logout(): Promise<void> {
  if (typeof window === 'undefined') return

  // Stop heartbeat FIRST to prevent it from detecting cleared localStorage as "other device"
  if (_heartbeatInterval) { clearInterval(_heartbeatInterval); _heartbeatInterval = null }
  if (_inactivityTimer) { clearTimeout(_inactivityTimer); _inactivityTimer = null }

  const sessionId = localStorage.getItem(SESSION_ID_KEY)
  const token = localStorage.getItem('crm_access_token')
  if (sessionId && token) {
    try {
      await fetch(apiUrl(`/auth/logout?sessionId=${sessionId}`), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      }).catch(() => { })
    } catch {
      // ignore
    }
  }

  // Clear local state
  clearAuthRole()
  localStorage.removeItem(DEMO_SESSION_KEY)
  localStorage.removeItem(SESSION_ID_KEY)
  localStorage.removeItem('crm_access_token')
  _authCache = null
}
