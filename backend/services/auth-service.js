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

function getSupabaseAuthConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !publishableKey) {
    throw authError('Supabase Auth is not configured on the backend', 500)
  }
  return { supabaseUrl, publishableKey }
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

  if (!response.ok) throw authError('Login session is invalid or expired', 401)

  const authUser = await response.json()
  const email = String(authUser.email || '').trim().toLowerCase()
  if (!email) throw authError('Authenticated user email is unavailable', 401)

  const actor = await prisma.user.findUnique({ where: { email } })
  if (!actor || !actor.isActive) throw authError('This account is inactive or unavailable', 403)

  return actor
}

async function requireAuthenticatedActor(prisma, req, allowedRoles) {
  const actor = await getAuthenticatedActor(prisma, req)
  if (allowedRoles?.length && !allowedRoles.includes(actor.role)) {
    throw authError('Forbidden: this login cannot access this portal', 403)
  }
  return actor
}

module.exports = {
  getAuthenticatedActor,
  requireAuthenticatedActor,
}
