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

  // Skip session validation for auth/me and session-check — they handle it themselves
  const path = String(req.url || '').split('?')[0]
  if (path === '/api/auth/me' || path === '/api/auth/session-check' || path === '/api/auth/logout') return

  // In production, session ID is mandatory for all authenticated requests.
  // This prevents clients from bypassing session enforcement by not sending the header.
  if (!sessionId) {
    if (process.env.NODE_ENV === 'production') {
      throw authError('Session ID is required. Please log in again.', 401)
    }
    return // Allow missing session ID in development for easier testing
  }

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

const jwt = require('jsonwebtoken')
const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  console.error('[CRITICAL] JWT_SECRET environment variable is not set. Server cannot start securely.')
  process.exit(1)
}

async function getAuthenticatedActor(prisma, req) {
  const token = getBearerToken(req)
  let decoded
  try {
    decoded = jwt.verify(token, JWT_SECRET)
  } catch (err) {
    console.error(`[auth-service] local session validation failed:`, err.message)
    throw authError('Login session is invalid or expired', 401)
  }

  const email = String(decoded.email || '').trim().toLowerCase()
  if (!email) throw authError('Authenticated user email is unavailable', 401)

  const isDevMockAllowed = process.env.NODE_ENV !== 'production'
  const tokenRole = String(decoded.role || '').toUpperCase()
  if (tokenRole === 'TECH' || tokenRole === 'TECH_LEAD') {
    try {
      let dbUser = null
      let dbErr = null
      try {
        dbUser = await prisma.user.findUnique({ where: { email } })
      } catch (err) {
        dbErr = err
      }
      if (!dbUser && dbErr && isDevMockAllowed) {
        console.warn('[auth-service] DB error during tech auth, using dev mock:', dbErr.message)
        const { findMockUserByEmail } = require('./mock-store')
        const mock = findMockUserByEmail(email)
        if (mock && mock.isActive) {
          dbUser = mock
        }
      } else if (dbErr) {
        throw dbErr
      }
      if (!dbUser || !dbUser.isActive || dbUser.deletedAt) throw authError('This account is inactive or unavailable', 403)
      return {
        id: dbUser.id,
        name: dbUser.name || decoded.name || email.split('@')[0],
        email,
        role: tokenRole === 'TECH_LEAD' ? 'TECH_LEAD' : 'TECH',
        isActive: true,
        teamId: dbUser.teamId || null,
        employeeId: dbUser.employeeId || null,
        designation: dbUser.designation || null,
        activeSessionId: dbUser.activeSessionId || null,
      }
    } catch (err) {
      if (err.statusCode) throw err
      console.error('[auth-service] DB error during tech auth:', err.message)
      throw authError('Database connection error. Please try again in a moment.', 503)
    }
  }

  try {
    let actor = null
    let dbErr = null
    try {
      actor = await prisma.user.findFirst({
        where: decoded.id ? { id: decoded.id } : { email },
        include: {
          internAssignments: {
            where: { status: 'ACTIVE' },
            take: 1,
          },
        },
      })
    } catch (err) {
      dbErr = err
    }

    if (!actor && dbErr && isDevMockAllowed) {
      console.warn('[auth-service] DB unavailable in dev, using mock fallback for:', email)
      const { findMockUserByEmail } = require('./mock-store')
      const mock = findMockUserByEmail(email)
      if (mock && mock.isActive) {
        return mock
      }
    } else if (dbErr) {
      throw dbErr
    }

    if (!actor || !actor.isActive || actor.deletedAt) throw authError('This account is inactive or unavailable', 403)

    // Temporary intern account expiration & revocation check
    if (actor.isTemporary) {
      const assignment = actor.internAssignments?.[0]
      if (!assignment || assignment.status === 'REVOKED') {
        throw authError('Your intern access has been revoked. Please contact HR or administrator.', 403)
      }
      if (assignment.status === 'EXPIRED' || (assignment.expiresAt && new Date(assignment.expiresAt) <= new Date())) {
        // Automatically mark expired and invalidate session
        prisma.internAssignment.update({
          where: { id: assignment.id },
          data: { status: 'EXPIRED' },
        }).catch(() => {})
        prisma.user.update({
          where: { id: actor.id },
          data: { isActive: false, activeSessionId: null },
        }).catch(() => {})
        throw authError('Your 17-day intern access has expired. Please contact HR or administrator.', 403)
      }
      actor.activeAssignmentId = assignment.id
    }
    return actor
  } catch (err) {
    if (err.statusCode) throw err
    console.error('[auth-service] DB error resolving actor:', err.message)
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
  if (String(userId || '').startsWith('mock-')) {
    return sessionId
  }
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { activeSessionId: sessionId },
    })
  } catch (err) {
    // Offline mock dev mode: DB is unreachable, session handled in memory
  }
  return sessionId
}

module.exports = {
  getAuthenticatedActor,
  requireAuthenticatedActor,
  getSessionId,
  validateActiveSession,
  activateNewSession,
}
