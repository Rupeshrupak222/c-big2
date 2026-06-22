/**
 * Firebase Admin Auth Service
 * Verifies Firebase ID tokens from the mobile app.
 * Maps Firebase UID → Supabase User record (by email or firebaseUid).
 */

let firebaseAdmin = null

function getFirebaseAdmin() {
  if (firebaseAdmin) return firebaseAdmin

  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY

  if (!projectId || !clientEmail || !privateKey) {
    const error = new Error('Firebase Admin SDK is not configured. Add FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY to .env')
    error.statusCode = 500
    throw error
  }

  const admin = require('firebase-admin')

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
    })
  }

  firebaseAdmin = admin
  return firebaseAdmin
}

function firebaseAuthError(message, statusCode = 401) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function getFirebaseBearerToken(req) {
  const authorization = String(req.headers.authorization || '')
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  if (!match?.[1]) throw firebaseAuthError('Firebase ID token is required in Authorization header')
  return match[1]
}

/**
 * Verify Firebase ID token and return decoded token payload.
 */
async function verifyFirebaseToken(token) {
  try {
    const admin = getFirebaseAdmin()
    const decoded = await admin.auth().verifyIdToken(token, true)
    return decoded
  } catch (err) {
    if (err.statusCode) throw err
    throw firebaseAuthError('Firebase token is invalid or expired')
  }
}

/**
 * Verify Firebase token from request and resolve the matching Supabase User.
 * Matching priority:
 *   1. firebaseUid field (after first link)
 *   2. email match (auto-links firebaseUid on first use)
 * Allowed roles can optionally be enforced.
 */
async function requireFirebaseActor(prisma, req, allowedRoles = null) {
  const token = getFirebaseBearerToken(req)
  const decoded = await verifyFirebaseToken(token)

  const firebaseUid = decoded.uid
  const firebaseEmail = String(decoded.email || '').trim().toLowerCase()

  if (!firebaseEmail || decoded.email_verified !== true) {
    throw firebaseAuthError('Firebase account has no email address linked', 403)
  }

  // Try find by firebaseUid first (fast path after first link)
  let user = await prisma.user.findUnique({ where: { firebaseUid } })

  // Fall back to email match and auto-link firebaseUid
  if (!user) {
    user = await prisma.user.findUnique({ where: { email: firebaseEmail } })
    if (user) {
      if (user.firebaseUid && user.firebaseUid !== firebaseUid) {
        throw firebaseAuthError('This employee account is already linked to another Firebase identity', 403)
      }
      // Auto-link Firebase UID to this Supabase user record
      user = await prisma.user.update({
        where: { id: user.id },
        data: { firebaseUid },
      })
    }
  }

  if (!user) {
    throw firebaseAuthError(
      `No employee account found for ${firebaseEmail}. Contact your HR admin.`,
      403,
    )
  }

  if (!user.isActive) {
    throw firebaseAuthError('This employee account is inactive. Contact your HR admin.', 403)
  }

  if (allowedRoles?.length && !allowedRoles.includes(user.role)) {
    throw firebaseAuthError(`Access denied. Required role: ${allowedRoles.join(' or ')}`, 403)
  }

  return user
}

module.exports = {
  verifyFirebaseToken,
  requireFirebaseActor,
}
