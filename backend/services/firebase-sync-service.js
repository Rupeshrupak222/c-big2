const path = require('path')
const crypto = require('crypto')
const dotenv = require('dotenv')
const admin = require('firebase-admin')
const { getFirestore } = require('firebase-admin/firestore')
const { getDatabase } = require('firebase-admin/database')

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: true })
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env'), override: true })

const KOLKATA_TIME_ZONE = 'Asia/Kolkata'
const DEFAULT_ATTENDANCE_INTERVAL_MS = 60 * 1000

let autoSyncRunning = false
let lastAttendanceSync = null
let lastAttendanceSyncError = null
let lastAnnouncementSync = null
let lastAnnouncementSyncError = null
let lastLeadsSync = null
let lastLeadsSyncError = null

const DB_PAUSE_MS = 5 * 60 * 1000
const FIRESTORE_QUOTA_PAUSE_MS = 30 * 60 * 1000
const ROSTER_CACHE_TTL_MS = 30 * 60 * 1000

let dbSyncPausedUntil = 0
let dbCheckPromise = null
let dbLastCheckedAt = 0

let firestoreQuotaPausedUntil = 0
let cachedRosterData = null
let cachedRosterFetchedAt = 0

function isQuotaExceededError(err) {
  if (!err) return false
  const msg = String(err.message || err.details || '')
  return err.code === 8 || /RESOURCE_EXHAUSTED|Quota exceeded/i.test(msg)
}

function pauseFirestoreQuota(err) {
  const alreadyPaused = Date.now() < firestoreQuotaPausedUntil
  firestoreQuotaPausedUntil = Date.now() + FIRESTORE_QUOTA_PAUSE_MS
  if (!alreadyPaused) {
    console.warn(`[firebase-sync] Firestore quota exceeded (RESOURCE_EXHAUSTED) — pausing automatic Firestore reads for 30 minutes`)
  }
}

function isFirestoreQuotaPaused() {
  return Date.now() < firestoreQuotaPausedUntil
}

function isDbUnavailableError(err) {
  if (!err) return false
  const code = err.code || ''
  const msg = String(err.message || '')
  return (
    code === 'P1001' ||
    code === 'P1010' ||
    code === 'P1017' ||
    /denied access|Can't reach database|Connection terminated|ECONNREFUSED|ETIMEDOUT/i.test(msg)
  )
}

function pauseDbSync(err) {
  const alreadyPaused = Date.now() < dbSyncPausedUntil
  dbSyncPausedUntil = Date.now() + DB_PAUSE_MS
  if (typeof leadSyncQueue !== 'undefined' && leadSyncQueue.clear) {
    leadSyncQueue.clear()
  }
  if (!alreadyPaused) {
    const lines = String(err?.message || '').trim().split('\n').map(s => s.trim()).filter(Boolean)
    const detail = lines[lines.length - 1] || err?.code || 'Database unavailable'
    console.warn(`[firebase-sync] Database unavailable/denied — pausing Firebase DB sync for 5 minutes (${detail})`)
  }
}

function isDbSyncPaused() {
  return Date.now() < dbSyncPausedUntil
}

async function ensureDbReady(prisma) {
  if (isDbSyncPaused()) return false
  // Re-verify once per minute when running, using a single shared promise so parallel callers don't stampede
  if (Date.now() - dbLastCheckedAt < 60 * 1000 && dbLastCheckedAt > 0) return true
  if (!dbCheckPromise) {
    dbCheckPromise = (async () => {
      try {
        await prisma.user.findFirst({ select: { id: true } })
        dbLastCheckedAt = Date.now()
        return true
      } catch (err) {
        if (isDbUnavailableError(err)) {
          pauseDbSync(err)
          return false
        }
        throw err
      } finally {
        dbCheckPromise = null
      }
    })()
  }
  return dbCheckPromise
}

// How often to sync leads from Firebase (default: every 5 minutes)
const LEADS_SYNC_INTERVAL_COUNT = Number(process.env.FIREBASE_LEADS_SYNC_EVERY_N_TICKS || 5)

function cleanString(value) {
  if (value === undefined || value === null) return ''
  return String(value).trim()
}

function hasFirebaseConfig() {
  return Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
}

function initializeFirebase() {
  if (admin.getApps().length) return admin.getApp()
  if (!hasFirebaseConfig()) {
    throw new Error('Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY')
  }

  const projectId = process.env.FIREBASE_PROJECT_ID
  return admin.initializeApp({
    credential: admin.cert({
      projectId,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`,
  })
}

function todayInKolkata(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86400000)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function parseDate(value) {
  if (!value) return null
  if (typeof value.toDate === 'function') return value.toDate()
  if (typeof value === 'number') return new Date(value)
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function parseCalendarDate(value) {
  const raw = cleanString(value)
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return new Date(`${iso[1]}-${iso[2]}-${iso[3]}T00:00:00.000Z`)

  const dmyDash = raw.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)
  if (dmyDash) {
    const day = dmyDash[1].padStart(2, '0')
    const month = dmyDash[2].padStart(2, '0')
    return new Date(`${dmyDash[3]}-${month}-${day}T00:00:00.000Z`)
  }

  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (slash) {
    const day = slash[1].padStart(2, '0')
    const month = slash[2].padStart(2, '0')
    return new Date(`${slash[3]}-${month}-${day}T00:00:00.000Z`)
  }

  const parsed = parseDate(value)
  if (!parsed) return null
  return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()))
}

function parseDateTime(dateValue, timeValue) {
  const cal = parseCalendarDate(dateValue)
  const date = cal ? cal.toISOString().slice(0, 10) : cleanString(dateValue).slice(0, 10)
  const time = cleanString(timeValue)
  if (!date || !time) return null
  const parsed = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}+05:30`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function parseAttendanceDateTime(row, dateKey, msFields, timeFields) {
  for (const field of msFields) {
    const value = row[field]
    if (value !== undefined && value !== null && Number(value)) return new Date(Number(value))
  }

  for (const field of timeFields) {
    const value = row[field]
    if (cleanString(value)) return parseDateTime(row.date || row.dateId || dateKey, value)
  }

  return null
}

function mapAttendanceStatus(status, isLate) {
  const raw = cleanString(status).toUpperCase().replace(/[-\s]/g, '_')
  if (raw === 'HALF_DAY') return 'HALF_DAY'
  if (raw === 'WORK_FROM_HOME') return 'WORK_FROM_HOME'
  if (raw === 'LEAVE') return 'LEAVE'
  if (raw === 'ABSENT') return 'ABSENT'
  if (raw === 'LATE' || isLate) return 'LATE'
  return 'PRESENT'
}

function normalizeSelfie(value) {
  const raw = cleanString(value)
  if (!raw) return null
  return raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').replace(/\s/g, '')
}

function normalizeFlatAttendanceDoc(doc, fallbackDateKey = '') {
  const data = typeof doc.data === 'function' ? (doc.data() || {}) : (doc || {})
  let uid = cleanString(data.userId || data.uid || data.firebaseUid)
  let dateId = cleanString(data.date || data.dateId)
  if ((!uid || !dateId) && doc.ref?.parent?.id === 'dates' && doc.ref?.parent?.parent?.id) {
    if (!uid) uid = cleanString(doc.ref.parent.parent.id)
    if (!dateId) dateId = cleanString(doc.id)
  }
  if ((!uid || !dateId) && doc.id && doc.id.includes('_')) {
    const lastUnderscore = doc.id.lastIndexOf('_')
    if (lastUnderscore > 0) {
      if (!uid) uid = cleanString(doc.id.slice(0, lastUnderscore))
      if (!dateId) dateId = cleanString(doc.id.slice(lastUnderscore + 1))
    }
  }
  if (!dateId && fallbackDateKey) dateId = fallbackDateKey
  if (!uid || !dateId) return null
  return { uid, dateId, ...data }
}

function parseFirebaseDate(value, fallback = new Date()) {
  if (!value) return fallback
  if (typeof value.toDate === 'function') return value.toDate()
  if (typeof value === 'number') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? fallback : date
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? fallback : parsed
}

function normalizePriority(value) {
  const raw = cleanString(value).toUpperCase()
  return ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(raw) ? raw : 'MEDIUM'
}

function normalizeAudience(value) {
  const raw = cleanString(value).toUpperCase()
  return raw || 'ALL'
}

function titleFromAnnouncement(row) {
  const explicit = cleanString(row.title || row.heading || row.subject)
  if (explicit) return explicit
  const content = cleanString(row.content || row.message || row.text)
  if (!content) return 'Firebase Announcement'
  return content.length > 48 ? `${content.slice(0, 45).trim()}...` : content
}

function contentFromAnnouncement(row) {
  return cleanString(row.content || row.message || row.text || row.title || row.heading || row.subject)
}

async function getDefaultAnnouncementActorId(prisma, requestedActorId) {
  if (requestedActorId) return requestedActorId
  const actor = await prisma.user.findFirst({
    where: { role: { in: ['HR', 'ADMIN'] }, isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  })
  if (!actor) throw new Error('No active HR/Admin user exists for Firebase announcement sync')
  return actor.id
}

async function getFirestoreDocsBatched(db, refs) {
  const snapshots = []
  for (let i = 0; i < refs.length; i += 100) {
    const batch = refs.slice(i, i + 100)
    if (batch.length > 0) {
      const batchSnaps = await db.getAll(...batch)
      snapshots.push(...batchSnaps)
    }
  }
  return snapshots
}

async function readFirebaseAttendance(dateKey, firebaseUids = []) {
  initializeFirebase()
  const db = getFirestore()
  const rowsByKey = new Map()

  const addRow = (row) => {
    if (!row) return
    const uid = cleanString(row.uid || row.userId || row.firebaseUid)
    const dateId = cleanString(row.date || row.dateId || dateKey)
    if (!uid || !dateId) return
    rowsByKey.set(`${uid}:${dateId}`, { ...row, uid, dateId })
  }

  // Build both YYYY-MM-DD and DD-MM-YYYY variants (mobile doc IDs use {uid}_{dd-MM-yyyy} or {uid}_{yyyy-MM-dd})
  const isoParts = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const ddMmYyyy = isoParts ? `${isoParts[3]}-${isoParts[2]}-${isoParts[1]}` : dateKey
  const dateWithSlash = dateKey.replace(/-/g, '/')
  const ddMmYyyySlash = ddMmYyyy.replace(/-/g, '/')

  // Query 1 + Query 3 combined via targeted db.getAll() lookups (NO full collection scan!)
  const cleanUids = [...new Set(firebaseUids.filter(Boolean))]
  const directRefs = []
  for (const uid of cleanUids) {
    directRefs.push(db.collection('attendance').doc(`${uid}_${dateKey}`))
    if (ddMmYyyy !== dateKey) {
      directRefs.push(db.collection('attendance').doc(`${uid}_${ddMmYyyy}`))
    }
    directRefs.push(db.collection('attendance').doc(uid).collection('dates').doc(dateKey))
  }

  // Query 2: indexed where queries by date field
  const dateVariants = [...new Set([dateKey, dateWithSlash, ddMmYyyy, ddMmYyyySlash])]
  const [directSnaps, ...whereResults] = await Promise.all([
    getFirestoreDocsBatched(db, directRefs),
    ...dateVariants.map(val => db.collection('attendance').where('date', '==', val).get()),
  ])

  for (const snap of directSnaps) {
    if (snap && snap.exists) {
      addRow(normalizeFlatAttendanceDoc(snap, dateKey))
    }
  }
  for (const result of whereResults) {
    for (const doc of result.docs) {
      addRow(normalizeFlatAttendanceDoc(doc, dateKey))
    }
  }

  return [...rowsByKey.values()]
}

/**
 * Fetch and cache the Firebase users + admins + hrs roster for 30 minutes
 * to avoid scanning full user/admin/hr collections twice on every sync.
 */
async function readFirebaseRosterData(forceRefresh = false) {
  if (!forceRefresh && cachedRosterData && (Date.now() - cachedRosterFetchedAt) < ROSTER_CACHE_TTL_MS) {
    return cachedRosterData
  }

  initializeFirebase()
  const db = getFirestore()
  const [usersSnapshot, adminsSnapshot, hrsSnapshot] = await Promise.all([
    db.collection('users').get(),
    db.collection('admins').get(),
    db.collection('hrs').get(),
  ])

  const adminUids = new Set(adminsSnapshot.docs.map(doc => doc.id))
  const userUids = usersSnapshot.docs.filter(doc => !adminUids.has(doc.id)).map(doc => doc.id)
  const hrUids = hrsSnapshot.docs.map(doc => doc.id)
  const rosterUids = [...new Set([...userUids, ...hrUids])]

  const rosterEmailByUid = new Map()
  for (const doc of [...usersSnapshot.docs, ...hrsSnapshot.docs]) {
    const data = doc.data() || {}
    const email = cleanString(data.email)
    if (email) rosterEmailByUid.set(doc.id, email)
  }

  cachedRosterData = { rosterUids, rosterEmailByUid }
  cachedRosterFetchedAt = Date.now()
  return cachedRosterData
}

async function readFirebaseAttendanceRoster() {
  const { rosterUids } = await readFirebaseRosterData()
  return rosterUids
}

/**
 * Build a uid -> email map from the Firebase users + hrs roster profiles.
 * Used as a matching fallback when an attendance record has no email of its own.
 * Read-only; never writes to Firebase.
 */
async function readFirebaseRosterEmails() {
  const { rosterEmailByUid } = await readFirebaseRosterData()
  return rosterEmailByUid
}

function summarizeFirebaseAttendance(rosterUids, attendance) {
  const statusByUid = new Map(
    attendance.map(row => [cleanString(row.uid), mapAttendanceStatus(row.status, row.isLate)]),
  )
  const summary = { total: rosterUids.length, present: 0, late: 0, halfDay: 0, absent: 0, leave: 0 }

  for (const uid of rosterUids) {
    switch (statusByUid.get(uid)) {
      case 'PRESENT':
      case 'WORK_FROM_HOME':
        summary.present += 1
        break
      case 'LATE':
        summary.late += 1
        break
      case 'HALF_DAY':
        summary.halfDay += 1
        break
      case 'LEAVE':
        summary.leave += 1
        break
      default:
        summary.absent += 1
    }
  }

  return summary
}

async function syncFirebaseAttendance(prisma, options = {}) {
  const dateKey = cleanString(options.date) || todayInKolkata()
  if (isFirestoreQuotaPaused()) {
    return {
      success: false,
      quotaPaused: true,
      reason: 'Firestore quota exceeded (paused 30m)',
      date: dateKey,
      read: 0,
      upserted: 0,
      skipped: 0,
      unmatched: [],
    }
  }
  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: { id: true, email: true, firebaseUid: true },
  })
  const userByFirebaseUid = new Map(users.filter(u => u.firebaseUid).map(user => [user.firebaseUid, user]))
  const userByEmail = new Map(users.map(user => [user.email.toLowerCase(), user]))
  let rosterUids
  let rosterEmailByUid
  let attendance
  try {
    rosterUids = await readFirebaseAttendanceRoster()
    // uid -> email from the Firebase roster profile, so we can still match a record
    // whose own attendance row doesn't carry an email field.
    rosterEmailByUid = await readFirebaseRosterEmails().catch(() => new Map())
    attendance = await readFirebaseAttendance(dateKey, rosterUids)
  } catch (err) {
    if (isQuotaExceededError(err)) {
      pauseFirestoreQuota(err)
      lastAttendanceSyncError = {
        message: 'Firestore quota exceeded (paused 30m)',
        syncedAt: new Date().toISOString(),
      }
      return {
        success: false,
        quotaPaused: true,
        reason: 'Firestore quota exceeded (paused 30m)',
        date: dateKey,
        read: 0,
        upserted: 0,
        skipped: 0,
        unmatched: [],
      }
    }
    throw err
  }
  const result = {
    success: true,
    date: dateKey,
    read: attendance.length,
    upserted: 0,
    skipped: 0,
    unmatched: [], // records we could not link to a CRM user (for HR visibility)
    summary: summarizeFirebaseAttendance(rosterUids, attendance),
  }

  for (const row of attendance) {
    const uid = cleanString(row.uid)
    let user = userByFirebaseUid.get(uid)
    // Fallback 1: match by email on the Firebase attendance record itself.
    // Fallback 2: match by the email on the Firebase roster profile for this uid.
    if (!user) {
      const candidateEmail = cleanString(row.email).toLowerCase() || cleanString(rosterEmailByUid.get(uid)).toLowerCase()
      if (candidateEmail) {
        user = userByEmail.get(candidateEmail)
        // Auto-link firebaseUid only on an exact email match (safe — same person).
        if (user && uid && !user.firebaseUid) {
          try {
            await prisma.user.update({ where: { id: user.id }, data: { firebaseUid: uid } })
            user.firebaseUid = uid
            userByFirebaseUid.set(uid, user)
          } catch { /* ignore duplicate UID conflicts */ }
        }
      }
    }
    const date = parseCalendarDate(row.date || row.dateId || dateKey)
    if (!user || !date) {
      result.skipped += 1
      // Surface WHO was dropped so HR can fix the account link, instead of the
      // record silently vanishing. We never guess/auto-create — just report.
      if (!user) {
        result.unmatched.push({
          uid,
          email: cleanString(row.email) || cleanString(rosterEmailByUid.get(uid)) || null,
          status: cleanString(row.status) || null,
        })
      }
      continue
    }

    const checkIn = parseAttendanceDateTime(row, dateKey, ['punchInMs', 'timestamp'], ['checkIn', 'punchInTime'])
    const checkOut = parseAttendanceDateTime(row, dateKey, ['punchOutMs', 'checkOutMs'], ['checkOut', 'punchOutTime'])
    const workMinutes = checkIn && checkOut ? Math.max(0, Math.round((checkOut - checkIn) / 60000)) : 0
    const status = mapAttendanceStatus(row.status, row.isLate)
    const earlyLeaveNote = row.earlyLeaveTime ? `Early leave: ${cleanString(row.earlyLeaveTime)}` : ''
    const notes = cleanString(row.lateReason || earlyLeaveNote) || null
    const checkInSelfie = normalizeSelfie(row.checkInSelfie || row.loginImage || row.loginSelfie)
    const checkOutSelfie = normalizeSelfie(row.checkOutSelfie || row.logoutImage || row.logoutSelfie)

    await prisma.attendanceRecord.upsert({
      where: { userId_date: { userId: user.id, date } },
      create: {
        id: crypto.randomUUID(),
        userId: user.id,
        date,
        checkIn,
        checkOut,
        status,
        workMinutes,
        notes,
        checkInSelfie,
        checkOutSelfie,
        updatedAt: new Date(),
      },
      update: {
        checkIn,
        checkOut,
        status,
        workMinutes,
        notes,
        checkInSelfie,
        checkOutSelfie,
        updatedAt: new Date(),
      },
    })
    result.upserted += 1
  }

  // Report any Firebase attendance records that could not be linked to a CRM user.
  // These are the people who appear in Firebase but are missing on the website —
  // usually an email mismatch or an unlinked account. Logged so HR can fix the link.
  if (result.unmatched.length > 0) {
    console.warn(
      `[attendance-sync] ${result.date}: ${result.unmatched.length} Firebase record(s) not linked to any CRM user:`,
      result.unmatched.map(u => `${u.email || '(no email)'} [${u.status || '?'}] uid=${u.uid}`).join(' | ')
    )
  }

  lastAttendanceSync = { ...result, syncedAt: new Date().toISOString() }
  lastAttendanceSyncError = null
  return result
}

async function syncRecentFirebaseAttendance(prisma) {
  const today = todayInKolkata()
  const results = [await syncFirebaseAttendance(prisma, { date: today })]

  // Only sync yesterday in the morning window (8 AM - 11 AM IST) to finalize previous day records
  try {
    const now = new Date()
    const istHour = parseInt(
      new Intl.DateTimeFormat('en-US', { timeZone: KOLKATA_TIME_ZONE, hour: 'numeric', hour12: false }).format(now),
      10
    )
    if (istHour >= 8 && istHour <= 11) {
      const yesterday = todayInKolkata(-1)
      results.push(await syncFirebaseAttendance(prisma, { date: yesterday }))
    }
  } catch {}

  return results
}

/**
 * Write / update a single attendance record back to Firebase Firestore.
 * Called by HR when manually saving attendance from the web dashboard so that
 * the mobile app and Firebase console also reflect the corrected check-in /
 * check-out times.
 *
 * @param {object} params
 * @param {string} params.firebaseUid   - Firebase UID of the employee
 * @param {string} params.dateKey       - YYYY-MM-DD date string
 * @param {Date|null} params.checkIn    - check-in DateTime (or null)
 * @param {Date|null} params.checkOut   - check-out DateTime (or null)
 * @param {string} params.status        - attendance status (PRESENT, LATE, …)
 * @param {string|null} params.notes    - optional notes
 * @param {number} params.workMinutes   - computed work duration in minutes
 */
async function writeFirebaseAttendance({ firebaseUid, dateKey, checkIn, checkOut, status, notes, workMinutes }) {
  if (!hasFirebaseConfig()) return   // Firebase not configured — skip silently
  if (!firebaseUid || !dateKey) return

  initializeFirebase()
  const db = getFirestore()

  // Convert status to the format the mobile app expects (Title Case for some,
  // raw SCREAMING_SNAKE for others — mirror what syncFirebaseAttendance reads back)
  const mobileStatus = {
    PRESENT: 'Present',
    LATE: 'Late',
    HALF_DAY: 'Half Day',
    ABSENT: 'Absent',
    LEAVE: 'Leave',
    WORK_FROM_HOME: 'Work From Home',
  }[status] || status

  const data = {
    userId: firebaseUid,
    date: dateKey,
    status: mobileStatus,
    isLate: status === 'LATE',
    // Store timestamps as milliseconds so parseAttendanceDateTime reads them back correctly
    punchInMs: checkIn ? checkIn.getTime() : null,
    punchOutMs: checkOut ? checkOut.getTime() : null,
    // Human-readable HH:MM strings (redundant fallback used by older app versions)
    checkIn: checkIn
      ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(checkIn)
      : null,
    checkOut: checkOut
      ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }).format(checkOut)
      : null,
    workMinutes: workMinutes || 0,
    notes: notes || null,
    updatedAt: Date.now(),
    source: 'HR_WEB',
  }

  // Flat doc pattern: {firebaseUid}_{YYYY-MM-DD}  (matches mobile app write pattern)
  const docId = `${firebaseUid}_${dateKey}`
  await db.collection('attendance').doc(docId).set(data, { merge: true })
}

// ─── Lead status mapping ──────────────────────────────────────────────────────
// Mobile app uses plain-English strings; Supabase uses SCREAMING_SNAKE_CASE enums
function mapLeadStatus(value) {
  const raw = cleanString(value).toUpperCase().replace(/[-\s]+/g, '_')
  if (raw === 'INTERESTED' || raw === 'HOT') return 'INTERESTED'
  if (raw === 'CONNECTED' || raw === 'CONTACTED' || raw === 'CALLED' || raw === 'CUSTOM') return 'CONNECTED'
  if (raw === 'DEMO' || raw === 'DEMO_SCHEDULED') return 'DEMO_SCHEDULED'
  if (raw === 'CONVERTED' || raw === 'SALES_DONE' || raw === 'SALE_DONE') return 'CONVERTED'
  if (raw === 'NOT_INTERESTED' || raw === 'LOST' || raw === 'NOT_CONNECTED' || raw === 'WRONG_NUMBER' || raw === 'BUSY') return 'LOST'
  return 'NEW'
}

async function readFirebaseLeads() {
  const app = initializeFirebase()
  const db = getFirestore()
  const leads = []

  // 1. Firestore — high-value leads (salesDone = true)
  if (!isFirestoreQuotaPaused()) {
    try {
      const snap = await db.collection('leads').get()
      for (const doc of snap.docs) {
        leads.push({ _source: 'firestore', id: doc.id, ...(doc.data() || {}) })
      }
      console.log(`Firebase leads sync: Firestore read ${snap.size} leads`)
    } catch (e) {
      if (isQuotaExceededError(e)) {
        pauseFirestoreQuota(e)
      } else {
        console.warn('Firebase leads sync: Firestore read failed:', e.message)
      }
    }
  }

  // 2. RTDB — all other leads stored under rtdb_leads/{userId}/{leadId}
  try {
    const rtdb = getDatabase()
    const rtdbPaths = ['rtdb_leads', 'leads_rtdb', 'leads']
    for (const rtdbPath of rtdbPaths) {
      const snap = await rtdb.ref(rtdbPath).get()
      if (!snap.exists()) continue
      const data = snap.val() || {}
      let count = 0
      for (const [uid, userLeads] of Object.entries(data)) {
        if (typeof userLeads !== 'object' || !userLeads) continue
        for (const [id, lead] of Object.entries(userLeads)) {
          if (typeof lead !== 'object' || !lead) continue
          leads.push({ _source: 'rtdb', id, userId: uid, ...(lead || {}) })
          count++
        }
      }
      console.log(`Firebase leads sync: RTDB path '${rtdbPath}' read ${count} leads`)
      break // stop at first path that exists
    }
  } catch (e) {
    console.warn('Firebase leads sync: RTDB read failed:', e.message)
  }

  return leads
}

// ─── Real-time lead listener ─────────────────────────────────────────────────
// Listens to rtdb_leads/{uid}/{leadId} for any add/change and syncs immediately.

// A simple concurrency-controlled queue to process async tasks without exhausting DB connections
class TaskQueue {
  constructor(concurrency = 2) {
    this.concurrency = concurrency
    this.queue = []
    this.activeCount = 0
  }

  push(task) {
    if (isDbSyncPaused()) return
    this.queue.push(task)
    this.next()
  }

  clear() {
    this.queue.length = 0
  }

  next() {
    if (isDbSyncPaused()) {
      this.queue.length = 0
      return
    }
    if (this.activeCount >= this.concurrency || this.queue.length === 0) {
      return
    }
    const task = this.queue.shift()
    this.activeCount++
    task().finally(() => {
      this.activeCount--
      this.next()
    })
  }
}

// Keep queue concurrency at or slightly below the Prisma connection limit (min 1, max 5)
const connectionLimit = parseInt(process.env.PRISMA_CONNECTION_LIMIT || '10', 10)
const queueConcurrency = Math.max(1, Math.min(connectionLimit, 5))
const leadSyncQueue = new TaskQueue(queueConcurrency)

let realtimeLeadListener = null
let realtimePrisma = null

async function upsertSingleLead(prisma, uid, leadId, lead) {
  if (!lead || typeof lead !== 'object') return
  if (isDbSyncPaused()) return
  const ready = await ensureDbReady(prisma).catch(() => false)
  if (!ready) return
  try {
    const name = cleanString(lead.name || lead.studentName || lead.candidateName) || 'Unknown'
    const mobile = cleanString(lead.phone || lead.mobile || lead.phoneNumber || lead.mobileNumber || '')
      .replace(/\D/g, '').slice(-10)
    if (!mobile || mobile.length < 4) return

    const firebaseId = `${uid}/${leadId}`
    const status = lead.salesDone === true ? 'CONVERTED' : mapLeadStatus(lead.status)
    const source = cleanString(lead.source || lead.notes || lead._source || 'Firebase')
    const email = cleanString(lead.email || lead.emailId || '') || null
    const callDuration = lead.duration != null ? parseInt(lead.duration, 10) || 0
      : lead.callDuration != null ? parseInt(lead.callDuration, 10) || 0
      : lead.talkDuration != null ? parseInt(lead.talkDuration, 10) || 0
      : null
    const createdAt = lead.calledAt
      ? new Date(Number(lead.calledAt) || lead.calledAt)
      : lead.updatedAt ? new Date(Number(lead.updatedAt) || lead.updatedAt) : new Date()

    // Resolve user/team
    const users = await prisma.user.findMany({
      where: { firebaseUid: uid },
      select: { id: true, teamId: true },
    })
    const assignedToId = users[0]?.id || null
    const teamId = assignedToId ? (await prisma.team.findFirst({
      where: { teamLeaderId: assignedToId },
      select: { id: true },
    }))?.id || users[0]?.teamId || null : null

    let retries = 1
    while (true) {
      try {
        const existing = await prisma.lead.findFirst({ where: { firebaseId }, select: { id: true, status: true } })
        if (existing) {
          const newP = STATUS_PRIORITY[status] || 0
          const dbP  = STATUS_PRIORITY[existing.status] || 0
          await prisma.lead.update({
            where: { id: existing.id },
            data: {
              name, status: newP >= dbP ? status : existing.status,
              source, email, assignedToId, teamId,
              ...(callDuration != null && { callDuration }),
              updatedAt: new Date(),
            },
          })
        } else {
          await prisma.lead.create({
            data: { firebaseId, name, mobile, email, source, status, assignedToId, teamId, callDuration, createdAt, updatedAt: new Date() },
          })
        }
        break // Success
      } catch (err) {
        if ((err.code === 'P2002' || err.code === 'P2025') && retries > 0) {
          retries--
          // Random backoff to avoid collision with the competing query
          await new Promise(r => setTimeout(r, 10 + Math.random() * 40))
          continue
        }
        throw err // Re-throw to be caught by the outer block
      }
    }
    lastLeadsSync = { upserted: 1, syncedAt: new Date().toISOString(), realtime: true }
  } catch (e) {
    if (isDbUnavailableError(e)) {
      pauseDbSync(e)
      return
    }
    // Don't crash the listener on a single bad record
    console.warn(`Realtime lead upsert failed (${uid}/${leadId}):`, e.message)
  }
}

function startRealtimeLeadsListener(prisma) {
  // Disabled: call history should NOT be stored in the Lead table.
  // Lead Management is only for manually uploaded/distributed leads.
  if (process.env.DISABLE_FIREBASE_LEADS_SYNC === 'true') {
    console.log('Firebase realtime leads listener DISABLED (DISABLE_FIREBASE_LEADS_SYNC=true)')
    return
  }
  if (!hasFirebaseConfig()) return
  if (realtimeLeadListener) return // already running

  try {
    initializeFirebase()
    const rtdb = getDatabase()
    realtimePrisma = prisma

    // Listen on the entire rtdb_leads node for any child change
    // onValue fires once with full data then again on any change → too heavy.
    // Instead listen per-user-node changes via onChildChanged on root.
    const ref = rtdb.ref('rtdb_leads')

    // When a user's lead subtree changes (add or update)
    const onUserChanged = (userSnap) => {
      const uid = userSnap.key
      const userLeads = userSnap.val() || {}
      for (const [leadId, lead] of Object.entries(userLeads)) {
        leadSyncQueue.push(() => upsertSingleLead(prisma, uid, leadId, lead))
      }
    }

    ref.on('child_added',   onUserChanged, e => console.warn('RTDB leads child_added error:', e.message))
    ref.on('child_changed', onUserChanged, e => console.warn('RTDB leads child_changed error:', e.message))

    realtimeLeadListener = ref
    console.log('🔴 Firebase realtime leads listener active on rtdb_leads (queue concurrency:', queueConcurrency, ')')
  } catch (e) {
    console.warn('Failed to start realtime leads listener:', e.message)
  }
}

function stopRealtimeLeadsListener() {
  if (realtimeLeadListener) {
    realtimeLeadListener.off('child_added')
    realtimeLeadListener.off('child_changed')
    realtimeLeadListener = null
    console.log('Firebase realtime leads listener stopped')
  }
}



// Status priority — higher = more valuable. We never downgrade a lead's status.
const STATUS_PRIORITY = { CONVERTED: 6, DEMO_SCHEDULED: 5, INTERESTED: 4, CONNECTED: 3, NEW: 2, LOST: 1 }

async function syncFirebaseLeads(prisma) {
  if (!hasFirebaseConfig()) return { success: false, skipped: true, reason: 'Firebase not configured' }

  const rawLeads = await readFirebaseLeads()
  const result = { success: true, read: rawLeads.length, upserted: 0, skipped: 0, errors: 0 }
  if (rawLeads.length === 0) return result

  // Build lookup maps
  const users = await prisma.user.findMany({
    where: { firebaseUid: { not: null } },
    select: { id: true, firebaseUid: true },
  })
  const userByFirebaseUid = new Map(users.map(u => [u.firebaseUid, u]))

  const teams = await prisma.team.findMany({ select: { id: true, teamLeaderId: true } })
  const teamByLeaderId = new Map(teams.map(t => [t.teamLeaderId, t.id]))

  // ── Step 1: Normalise every Firebase lead — one CRM row per Firebase record ──
  // firebaseId = "<uid>/<leadId>" ensures uniqueness across users
  const normalised = []
  for (const lead of rawLeads) {
    try {
      const rawId = cleanString(lead.id)
      if (!rawId) { result.skipped++; continue }

      const name = cleanString(lead.name || lead.studentName || lead.candidateName) || 'Unknown'

      const mobile = cleanString(
        lead.phone || lead.mobile || lead.phoneNumber || lead.mobileNumber || ''
      ).replace(/\D/g, '').slice(-10)
      if (!mobile || mobile.length < 4) { result.skipped++; continue }

      const uid = cleanString(lead.userId || lead.uid || lead.firebaseUid)
      // Composite key so the same leadId from two users doesn't collide
      const firebaseId = uid ? `${uid}/${rawId}` : rawId

      const status = lead.salesDone === true ? 'CONVERTED' : mapLeadStatus(lead.status)
      const source = cleanString(lead.source || lead.notes || lead._source || 'Firebase')
      const email = cleanString(lead.email || lead.emailId || '') || null
      const callDuration = lead.duration != null ? parseInt(lead.duration, 10) || 0
        : lead.callDuration != null ? parseInt(lead.callDuration, 10) || 0
        : lead.talkDuration != null ? parseInt(lead.talkDuration, 10) || 0
        : null
      const createdAt = lead.calledAt
        ? new Date(Number(lead.calledAt) || lead.calledAt)
        : lead.updatedAt
          ? new Date(Number(lead.updatedAt) || lead.updatedAt)
          : new Date()

      const assignedUser = uid ? userByFirebaseUid.get(uid) : null
      const assignedToId = assignedUser?.id || null
      const teamId = assignedToId ? (teamByLeaderId.get(assignedToId) || null) : null

      normalised.push({ firebaseId, name, mobile, email, source, status, assignedToId, teamId, callDuration, createdAt, updatedAt: new Date() })
    } catch {
      result.errors++
    }
  }

  // ── Step 2: Fetch existing leads keyed by firebaseId ──
  const existingLeads = await prisma.lead.findMany({
    where: { firebaseId: { not: null } },
    select: { id: true, firebaseId: true, status: true },
  })
  const existingByFirebaseId = new Map(existingLeads.map(l => [l.firebaseId, l]))

  const toCreate = []
  const toUpdate = []

  for (const lead of normalised) {
    const existing = existingByFirebaseId.get(lead.firebaseId)
    if (existing) {
      // Never downgrade status
      const newPriority = STATUS_PRIORITY[lead.status] || 0
      const dbPriority  = STATUS_PRIORITY[existing.status] || 0
      toUpdate.push({
        id: existing.id,
        data: {
          name:         lead.name,
          status:       newPriority >= dbPriority ? lead.status : existing.status,
          source:       lead.source,
          email:        lead.email,
          assignedToId: lead.assignedToId,
          teamId:       lead.teamId,
          updatedAt:    new Date(),
        },
      })
    } else {
      toCreate.push(lead)
    }
  }

  // ── Step 3: Batch create ──
  const BATCH = 500
  for (let i = 0; i < toCreate.length; i += BATCH) {
    const batch = toCreate.slice(i, i + BATCH)
    try {
      const res = await prisma.lead.createMany({ data: batch, skipDuplicates: true })
      result.upserted += res.count
    } catch (e) {
      result.errors += batch.length
    }
  }

  // ── Step 4: Batch update via raw SQL (single round-trip per 500 rows) ──
  const UPDATE_CHUNK = 500
  for (let i = 0; i < toUpdate.length; i += UPDATE_CHUNK) {
    const chunk = toUpdate.slice(i, i + UPDATE_CHUNK)
    try {
      const params = []
      const rows = chunk.map(({ id, data }, idx) => {
        const base = idx * 8
        params.push(
          id,
          data.name,
          data.status,
          data.source,
          data.email ?? null,
          data.assignedToId ?? null,
          data.teamId ?? null,
          data.updatedAt,
        )
        return `($${base + 1}::text, $${base + 2}::text, $${base + 3}::"LeadStatus", $${base + 4}::text, $${base + 5}::text, $${base + 6}::text, $${base + 7}::text, $${base + 8}::timestamp)`
      })
      await prisma.$executeRawUnsafe(
        `UPDATE "Lead" AS l SET
          name           = v.name,
          status         = v.status::"LeadStatus",
          source         = v.source,
          email          = v.email,
          "assignedToId" = v.assigned_to_id,
          "teamId"       = v.team_id,
          "updatedAt"    = v.updated_at
        FROM (VALUES ${rows.join(',')}) AS v(id, name, status, source, email, assigned_to_id, team_id, updated_at)
        WHERE l.id = v.id`,
        ...params
      )
      result.upserted += chunk.length
    } catch (e) {
      for (const { id, data } of chunk) {
        try {
          await prisma.lead.update({ where: { id }, data })
          result.upserted++
        } catch {
          result.errors++
        }
      }
    }
  }

  lastLeadsSync = { ...result, syncedAt: new Date().toISOString() }
  lastLeadsSyncError = null
  console.log(`Firebase leads sync done: ${result.upserted} upserted, ${result.skipped} skipped, ${result.errors} errors`)
  return result
}


async function readFirebaseAnnouncements() {
  initializeFirebase()
  const snapshot = await getFirestore().collection('announcements').get()
  return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() || {}) }))
}

let _lastAnnouncementSyncTime = 0

async function syncFirebaseAnnouncements(prisma, options = {}) {
  if (isFirestoreQuotaPaused()) {
    return {
      success: false,
      quotaPaused: true,
      reason: 'Firestore quota exceeded (paused 30m)',
      read: 0,
      upserted: 0,
      skipped: 0,
    }
  }

  const now = Date.now()
  // Throttle auto-sync reads of announcements to once every 30 minutes unless forced
  if (!options.force && now - _lastAnnouncementSyncTime < 30 * 60 * 1000 && lastAnnouncementSync) {
    return lastAnnouncementSync
  }

  const actorId = await getDefaultAnnouncementActorId(prisma, options.actorId)
  let rows
  try {
    rows = await readFirebaseAnnouncements()
  } catch (err) {
    if (isQuotaExceededError(err)) {
      pauseFirestoreQuota(err)
      lastAnnouncementSyncError = {
        message: 'Firestore quota exceeded (paused 30m)',
        syncedAt: new Date().toISOString(),
      }
      return {
        success: false,
        quotaPaused: true,
        reason: 'Firestore quota exceeded (paused 30m)',
        read: 0,
        upserted: 0,
        skipped: 0,
      }
    }
    throw err
  }
  const result = { success: true, read: rows.length, upserted: 0, skipped: 0 }

  for (const row of rows) {
    const content = contentFromAnnouncement(row)
    if (!content) {
      result.skipped += 1
      continue
    }

    const createdAt = parseFirebaseDate(row.createdAt || row.timestamp)
    const updatedAt = parseFirebaseDate(row.updatedAt, createdAt)
    const isPublished = row.isPublished !== false && row.published !== false

    await prisma.announcement.upsert({
      where: { id: row.id },
      create: {
        id: row.id,
        title: titleFromAnnouncement(row),
        content,
        priority: normalizePriority(row.priority),
        audience: normalizeAudience(row.audience || row.target),
        isPublished,
        publishedAt: isPublished ? parseFirebaseDate(row.publishedAt, createdAt) : null,
        createdById: actorId,
        createdAt,
        updatedAt,
      },
      update: {
        title: titleFromAnnouncement(row),
        content,
        priority: normalizePriority(row.priority),
        audience: normalizeAudience(row.audience || row.target),
        isPublished,
        publishedAt: isPublished ? parseFirebaseDate(row.publishedAt, createdAt) : null,
        updatedAt,
      },
    })
    result.upserted += 1
  }

  _lastAnnouncementSyncTime = Date.now()
  lastAnnouncementSync = { ...result, syncedAt: new Date().toISOString() }
  lastAnnouncementSyncError = null
  return result
}

async function publishAnnouncementToFirebase(announcement) {
  if (!hasFirebaseConfig()) return { success: false, skipped: true, reason: 'Firebase Admin env vars missing' }
  initializeFirebase()
  const createdAt = parseFirebaseDate(announcement.createdAt)
  const updatedAt = parseFirebaseDate(announcement.updatedAt, createdAt)
  await getFirestore().collection('announcements').doc(announcement.id).set({
    title: announcement.title,
    text: announcement.content,
    content: announcement.content,
    priority: announcement.priority,
    audience: announcement.audience,
    isPublished: announcement.isPublished,
    published: announcement.isPublished,
    publishedAt: announcement.publishedAt ? parseFirebaseDate(announcement.publishedAt).getTime() : null,
    createdAt: createdAt.getTime(),
    updatedAt: updatedAt.getTime(),
    source: 'crm-supabase',
  }, { merge: true })
  return { success: true, id: announcement.id }
}

async function deleteFirebaseAnnouncement(id) {
  if (!hasFirebaseConfig()) return { success: false, skipped: true, reason: 'Firebase Admin env vars missing' }
  initializeFirebase()
  await getFirestore().collection('announcements').doc(id).delete()
  return { success: true, id }
}

function startFirebaseAttendanceAutoSync(prisma) {
  if (process.env.DISABLE_FIREBASE_ATTENDANCE_SYNC === 'true') return null
  if (!hasFirebaseConfig()) {
    console.warn('Firebase attendance auto-sync disabled: missing Firebase Admin env vars.')
    return null
  }

  // ── Check if current IST time is within office attendance hours (8:00 AM to 9:30 PM IST) ──
  function isInSyncWindow() {
    try {
      const now = new Date()
      const istHour = parseInt(
        new Intl.DateTimeFormat('en-US', { timeZone: KOLKATA_TIME_ZONE, hour: 'numeric', hour12: false }).format(now),
        10
      )
      // Office hours window: 8:00 AM to 9:30 PM IST (8 to 21)
      // Night hours (10 PM to 8 AM) employees are not checking in or out
      return istHour >= 8 && istHour <= 21
    } catch {
      return true
    }
  }

  // Optimized sync interval: 20 minutes (configurable via FIREBASE_ATTENDANCE_SYNC_INTERVAL_MS)
  const intervalMs = Math.max(
    5 * 60 * 1000,
    Number(process.env.FIREBASE_ATTENDANCE_SYNC_INTERVAL_MS || 20 * 60 * 1000)
  )

  let tickCount = 0

  const run = async () => {
    if (autoSyncRunning) return
    if (isDbSyncPaused()) return
    if (isFirestoreQuotaPaused()) return

    // Only sync during allowed time windows
    if (!isInSyncWindow()) return

    autoSyncRunning = true
    tickCount++
    try {
      // Attendance + announcements
      const results = await syncRecentFirebaseAttendance(prisma)
      const announcements = isFirestoreQuotaPaused()
        ? { upserted: 0, read: 0 }
        : await syncFirebaseAnnouncements(prisma)
      const summary = results.map(item => `${item.date}: ${item.upserted}/${item.read}`).join(', ')

      // Leads — throttle full Firestore/RTDB sweep (every N ticks; RTDB realtime listener handles instant updates)
      let leadsMsg = ''
      const leadsInterval = Math.max(1, LEADS_SYNC_INTERVAL_COUNT || 5)
      const shouldSyncLeads = (tickCount - 1) % leadsInterval === 0
      if (
        process.env.DISABLE_FIREBASE_LEADS_SYNC !== 'true' &&
        !isDbSyncPaused() &&
        !isFirestoreQuotaPaused() &&
        shouldSyncLeads
      ) {
        try {
          const leadsResult = await syncFirebaseLeads(prisma)
          leadsMsg = `; leads ${leadsResult.upserted}/${leadsResult.read}`
        } catch (leadsErr) {
          if (isDbUnavailableError(leadsErr)) {
            pauseDbSync(leadsErr)
          } else if (isQuotaExceededError(leadsErr)) {
            pauseFirestoreQuota(leadsErr)
          } else {
            lastLeadsSyncError = { message: leadsErr.message, syncedAt: new Date().toISOString() }
            console.error('Firebase leads sync failed:', leadsErr.message)
          }
        }
      }

      if (!isFirestoreQuotaPaused()) {
        console.log(`Firebase auto-sync complete (attendance ${summary}; announcements ${announcements.upserted}/${announcements.read}${leadsMsg}) [window sync]`)
      }
    } catch (error) {
      if (isDbUnavailableError(error)) {
        pauseDbSync(error)
        return
      }
      if (isQuotaExceededError(error)) {
        pauseFirestoreQuota(error)
        lastAttendanceSyncError = {
          message: 'Firestore quota exceeded (paused 30m)',
          syncedAt: new Date().toISOString(),
        }
        lastAnnouncementSyncError = lastAttendanceSyncError
        return
      }
      lastAttendanceSyncError = {
        message: error.message || 'Firebase auto-sync failed',
        syncedAt: new Date().toISOString(),
      }
      lastAnnouncementSyncError = lastAttendanceSyncError
      console.error('Firebase auto-sync failed:', error.message || error)
    } finally {
      autoSyncRunning = false
    }
  }

  const firstRunDelay = Math.max(1000, Number(process.env.FIREBASE_SYNC_START_DELAY_MS || 10000))
  const firstRunTimer = setTimeout(() => { void run() }, firstRunDelay)
  const interval = setInterval(() => { void run() }, intervalMs)
  firstRunTimer.unref?.()
  interval.unref?.()

  console.log(`Firebase auto-sync scheduled: runs every ${Math.round(intervalMs / 60000)} min during office hours (8:00 AM - 9:30 PM IST)`)

  return { interval, run }
}

function getFirebaseAttendanceSyncStatus() {
  return {
    success: true,
    enabled: process.env.DISABLE_FIREBASE_ATTENDANCE_SYNC !== 'true' && hasFirebaseConfig(),
    running: autoSyncRunning,
    lastSync: lastAttendanceSync,
    lastError: lastAttendanceSyncError,
    announcements: {
      lastSync: lastAnnouncementSync,
      lastError: lastAnnouncementSyncError,
    },
    leads: {
      enabled: process.env.DISABLE_FIREBASE_LEADS_SYNC !== 'true',
      realtimeActive: realtimeLeadListener !== null,
      lastSync: lastLeadsSync,
      lastError: lastLeadsSyncError,
    },
  }
}

/**
 * Read call history for a specific user directly from Firebase RTDB.
 * Reads from /callRecords/{userId} which stores every call permanently
 * with unique keys {userId}_{phone}_{calledAtMs}.
 */
async function getFirebaseCallHistory(firebaseUid, userEmail) {
  if (!hasFirebaseConfig() || !firebaseUid) return []

  try {
    initializeFirebase()
    const rtdb = getDatabase()

    // Read from /callRecords/{userId} — every call is stored permanently
    const snap = await rtdb.ref(`callRecords/${firebaseUid}`).get()
    if (snap.exists()) {
      const records = snap.val() || {}
      const results = []

      for (const [key, record] of Object.entries(records)) {
        if (!record || typeof record !== 'object') continue

        const mobile = cleanString(record.phone || record.mobile || '')
          .replace(/\D/g, '').slice(-10)

        const callDuration = record.duration != null ? parseInt(record.duration, 10) || 0 : 0

        const createdAt = record.calledAt
          ? new Date(Number(record.calledAt) || record.calledAt)
          : new Date()

        results.push({
          firebaseId: key,
          name: cleanString(record.name || '') || 'Manual Dial',
          mobile,
          email: null,
          source: cleanString(record.note || 'Firebase'),
          status: record.salesDone === true ? 'CONVERTED' : mapLeadStatus(record.status),
          callDuration,
          createdAt,
        })
      }

      return results
    }

    // Fallback: try rtdb_leads if callRecords doesn't exist for this user
    const rtdbPaths = ['rtdb_leads', 'leads_rtdb', 'leads']
    const usernameKey = userEmail ? userEmail.split('@')[0].toLowerCase() : null

    for (const rtdbPath of rtdbPaths) {
      const results = []

      const uidSnap = await rtdb.ref(`${rtdbPath}/${firebaseUid}`).get()
      if (uidSnap.exists()) {
        const userLeads = uidSnap.val() || {}
        for (const [leadId, lead] of Object.entries(userLeads)) {
          if (!lead || typeof lead !== 'object') continue

          const mobile = cleanString(lead.phone || lead.mobile || lead.phoneNumber || lead.mobileNumber || '')
            .replace(/\D/g, '').slice(-10)
          const callDuration = lead.duration != null ? parseInt(lead.duration, 10) || 0 : 0
          const createdAt = lead.calledAt
            ? new Date(Number(lead.calledAt) || lead.calledAt)
            : lead.updatedAt ? new Date(Number(lead.updatedAt) || lead.updatedAt) : new Date()

          results.push({
            firebaseId: `${firebaseUid}/${leadId}`,
            name: cleanString(lead.name || lead.studentName || lead.candidateName) || 'Manual Dial',
            mobile,
            email: cleanString(lead.email || lead.emailId || '') || null,
            source: cleanString(lead.source || lead.notes || lead._source || 'Firebase'),
            status: lead.salesDone === true ? 'CONVERTED' : mapLeadStatus(lead.status),
            callDuration,
            createdAt,
          })
        }
      }

      if (results.length > 0) return results
    }
  } catch (e) {
    console.warn('getFirebaseCallHistory failed:', e.message)
  }

  return []
}

module.exports = {
  deleteFirebaseAnnouncement,
  getFirebaseAttendanceSyncStatus,
  getFirebaseCallHistory,
  hasFirebaseConfig,
  initializeFirebase,
  isFirestoreQuotaPaused,
  isQuotaExceededError,
  normalizeFlatAttendanceDoc,
  parseCalendarDate,
  parseDateTime,
  pauseFirestoreQuota,
  publishAnnouncementToFirebase,
  startFirebaseAttendanceAutoSync,
  startRealtimeLeadsListener,
  stopRealtimeLeadsListener,
  syncFirebaseAttendance,
  syncFirebaseAnnouncements,
  syncFirebaseLeads,
  writeFirebaseAttendance,
}
