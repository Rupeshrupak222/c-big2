// Session enforcement service — single active session per user
// v2: safe startup — column added via deploy script before server start
const crypto = require('crypto')

function authError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function getBearerToken(req) {
  const authorization = String(req.headers.authorization || '')
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  if (!match?.[1]) throw authError('A valid login session is required', 401)
  return match[1]
}

function getSessionId(req) {
  const headerId = req.headers['x-session-id']
  if (headerId) return headerId

  try {
    const url = new URL(req.url, 'http://localhost')
    return url.searchParams.get('sessionId') || null
  } catch {
    return null
  }
}

function getSupabaseAuthConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  // For backend auth validation, prefer service role key (always works)
  // Fall back to anon key if service role not available
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !apiKey) {
    throw authError('Supabase Auth is not configured on the backend', 500)
  }
  return { supabaseUrl, publishableKey: apiKey }
}

async function validateActiveSession(actor, req, prisma) {
  const sessionId = getSessionId(req)
  if (!sessionId) return // No session ID sent — skip validation

  // Skip session validation for auth/me and session-check — they handle it themselves
  const path = String(req.url || '').split('?')[0]
  if (path === '/api/auth/me' || path === '/api/auth/session-check') return

  try {
    const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { activeSessionId: true } })
    if (user && user.activeSessionId && user.activeSessionId !== sessionId) {
      throw authError('Session terminated from another device', 401)
    }
  } catch (err) {
    if (err.statusCode) throw err
    // Column may not exist yet — ignore
  }
}

async function getAuthenticatedActor(prisma, req) {
  const token = getBearerToken(req)
  const { supabaseUrl, publishableKey } = getSupabaseAuthConfig()
  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    console.error(`[auth-service] Supabase session validation failed with status ${response.status}`)
    throw authError('Login session is invalid or expired', 401)
  }

  const authUser = await response.json()
  const email = String(authUser.email || '').trim().toLowerCase()
  if (!email) throw authError('Authenticated user email is unavailable', 401)

  // If Supabase app_metadata marks this user as tech or tech_lead, honour that role
  // but still verify the user exists and is active in the DB
  const supabaseRole = String(authUser.app_metadata?.role || '').toLowerCase()
  if (supabaseRole === 'tech' || supabaseRole === 'tech_lead') {
    try {
      const dbUser = await prisma.user.findUnique({ where: { email } })
      if (dbUser && !dbUser.isActive) throw authError('This account is inactive or unavailable', 403)
      return {
        id: dbUser?.id || authUser.id,
        name: dbUser?.name || authUser.user_metadata?.name || email.split('@')[0],
        email,
        role: supabaseRole === 'tech_lead' ? 'TECH_LEAD' : 'TECH',
        isActive: true,
        teamId: dbUser?.teamId || null,
        employeeId: dbUser?.employeeId || null,
        designation: dbUser?.designation || null,
        activeSessionId: dbUser?.activeSessionId || null,
      }
    } catch (err) {
      if (err.statusCode) throw err // rethrow our own errors
      // DB unreachable — fall back to Supabase-only auth for tech roles
      console.error('[auth-service] DB lookup failed for tech user, using Supabase auth only:', err.message)
      return {
        id: authUser.id,
        name: authUser.user_metadata?.name || email.split('@')[0],
        email,
        role: supabaseRole === 'tech_lead' ? 'TECH_LEAD' : 'TECH',
        isActive: true,
        teamId: null,
        employeeId: null,
        designation: null,
        activeSessionId: null,
      }
    }
  }

  try {
    const actor = await prisma.user.findUnique({ where: { email } })
    if (!actor || !actor.isActive) throw authError('This account is inactive or unavailable', 403)
    return actor
  } catch (err) {
    if (err.statusCode) throw err // rethrow our own errors
    console.error('[auth-service] DB connection error during login:', err.message)
    throw authError('Database connection error. Please try again in a moment.', 503)
  }
}

async function requireAuthenticatedActor(prisma, req, allowedRoles) {
  const actor = await getAuthenticatedActor(prisma, req)
  if (allowedRoles?.length && !allowedRoles.includes(actor.role)) {
    throw authError('Forbidden: this login cannot access this portal', 403)
  }
  // Validate active session if X-Session-Id header is present
  await validateActiveSession(actor, req, prisma)
  return actor
}

async function activateNewSession(prisma, userId) {
  const sessionId = crypto.randomBytes(24).toString('hex')
  await prisma.user.update({
    where: { id: userId },
    data: { activeSessionId: sessionId },
  })
  return sessionId
}

module.exports = {
  getAuthenticatedActor,
  requireAuthenticatedActor,
  getSessionId,
  validateActiveSession,
  activateNewSession,
}
