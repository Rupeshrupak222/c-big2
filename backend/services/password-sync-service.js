/**
 * Password Sync Service
 * Keeps passwords in sync between Firebase Auth (mobile app) and Supabase Auth (CRM website).
 *
 * Strategy:
 * - When a user changes their password via CRM → update both Supabase AND Firebase
 * - When a user changes their password via mobile app → update both Firebase AND Supabase
 * - Single source of truth: the LAST password set wins in both systems
 */

const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })

// ─── Firebase Admin ──────────────────────────────────────────────────────────

let _firebaseAdmin = null

function getFirebaseAdmin() {
  if (_firebaseAdmin) return _firebaseAdmin

  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY

  if (!projectId || !clientEmail || !privateKey) {
    return null // Firebase not configured
  }

  const { initializeApp, getApps, cert } = require('firebase-admin/app')
  const { getAuth } = require('firebase-admin/auth')

  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
    })
  }

  _firebaseAdmin = { auth: getAuth }
  return _firebaseAdmin
}

// ─── Supabase Admin ──────────────────────────────────────────────────────────

function getSupabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return { url, key }
}

// ─── Update password in Firebase ─────────────────────────────────────────────

async function updateFirebasePassword(email, newPassword) {
  const fb = getFirebaseAdmin()
  if (!fb) {
    console.warn('[password-sync] Firebase not configured, skipping Firebase password update')
    return { success: false, reason: 'firebase_not_configured' }
  }

  const auth = fb.auth()

  try {
    // Find user by email in Firebase
    const userRecord = await auth.getUserByEmail(email)
    await auth.updateUser(userRecord.uid, { password: newPassword })
    console.log(`[password-sync] Firebase password updated for ${email}`)
    return { success: true }
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      // User doesn't exist in Firebase — create them
      try {
        await auth.createUser({
          email,
          password: newPassword,
          emailVerified: true,
        })
        console.log(`[password-sync] Firebase user created for ${email}`)
        return { success: true, created: true }
      } catch (createErr) {
        console.error(`[password-sync] Failed to create Firebase user for ${email}:`, createErr.message)
        return { success: false, reason: createErr.message }
      }
    }
    console.error(`[password-sync] Failed to update Firebase password for ${email}:`, err.message)
    return { success: false, reason: err.message }
  }
}

// ─── Update password in Supabase ─────────────────────────────────────────────

async function updateSupabasePassword(email, newPassword) {
  const config = getSupabaseAdminConfig()
  if (!config) {
    console.warn('[password-sync] Supabase not configured, skipping Supabase password update')
    return { success: false, reason: 'supabase_not_configured' }
  }

  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    'Content-Type': 'application/json',
  }

  try {
    // Find existing user by email
    const listRes = await fetch(
      `${config.url}/auth/v1/admin/users?email=${encodeURIComponent(email)}`,
      { headers }
    )
    const listData = await listRes.json()
    const users = Array.isArray(listData) ? listData : listData.users || []
    const existing = users.find(u => u.email?.toLowerCase() === email.toLowerCase())

    if (!existing) {
      // User doesn't exist in Supabase — create them
      const res = await fetch(`${config.url}/auth/v1/admin/users`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email,
          password: newPassword,
          email_confirm: true,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.msg || err.message || `HTTP ${res.status}`)
      }
      console.log(`[password-sync] Supabase user created for ${email}`)
      return { success: true, created: true }
    }

    // Update existing user's password
    const res = await fetch(`${config.url}/auth/v1/admin/users/${existing.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ password: newPassword }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.msg || err.message || `HTTP ${res.status}`)
    }
    console.log(`[password-sync] Supabase password updated for ${email}`)
    return { success: true }
  } catch (err) {
    console.error(`[password-sync] Failed to update Supabase password for ${email}:`, err.message)
    return { success: false, reason: err.message }
  }
}

// ─── Unified: Change password in BOTH systems ────────────────────────────────

/**
 * Changes the password for a user in both Firebase and Supabase simultaneously.
 * @param {string} email - The user's email
 * @param {string} newPassword - The new password to set
 * @param {string} source - Where the change originated: 'crm' or 'mobile'
 * @returns {object} Result with status for each system
 */
async function syncPassword(email, newPassword, source = 'crm') {
  const normalizedEmail = email.trim().toLowerCase()

  console.log(`[password-sync] Syncing password for ${normalizedEmail} (initiated from: ${source})`)

  // Update both in parallel
  const [firebaseResult, supabaseResult] = await Promise.all([
    updateFirebasePassword(normalizedEmail, newPassword),
    updateSupabasePassword(normalizedEmail, newPassword),
  ])

  const result = {
    success: firebaseResult.success || supabaseResult.success,
    email: normalizedEmail,
    source,
    firebase: firebaseResult,
    supabase: supabaseResult,
  }

  if (result.success) {
    console.log(`[password-sync] ✅ Password synced for ${normalizedEmail}`)
  } else {
    console.error(`[password-sync] ❌ Password sync failed for ${normalizedEmail}`)
  }

  return result
}

/**
 * Change password initiated from CRM (Supabase).
 * Updates Supabase first (since user is authenticated there), then syncs to Firebase.
 */
async function changePasswordFromCRM(email, currentPassword, newPassword) {
  const normalizedEmail = email.trim().toLowerCase()
  const config = getSupabaseAdminConfig()
  if (!config) throw new Error('Supabase not configured')

  // Verify current password by attempting sign-in
  const verifyRes = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: config.key,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: normalizedEmail, password: currentPassword }),
  })

  if (!verifyRes.ok) {
    const err = new Error('Current password is incorrect')
    err.statusCode = 401
    throw err
  }

  // Password verified — now update in both systems
  return syncPassword(normalizedEmail, newPassword, 'crm')
}

/**
 * Change password initiated from mobile app (Firebase).
 * The mobile app has already changed the Firebase password, so we just sync to Supabase.
 */
async function changePasswordFromMobile(email, newPassword) {
  return updateSupabasePassword(email.trim().toLowerCase(), newPassword)
}

module.exports = {
  syncPassword,
  changePasswordFromCRM,
  changePasswordFromMobile,
  updateFirebasePassword,
  updateSupabasePassword,
}
