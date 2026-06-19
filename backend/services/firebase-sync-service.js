const path = require('path')
const crypto = require('crypto')
const dotenv = require('dotenv')
const admin = require('firebase-admin')
const { getFirestore } = require('firebase-admin/firestore')

dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') })

const KOLKATA_TIME_ZONE = 'Asia/Kolkata'
const DEFAULT_ATTENDANCE_INTERVAL_MS = 60 * 1000

let autoSyncRunning = false
let lastAttendanceSync = null
let lastAttendanceSyncError = null
let lastAnnouncementSync = null
let lastAnnouncementSyncError = null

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
  const date = cleanString(dateValue).slice(0, 10)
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

function normalizeFlatAttendanceDoc(doc) {
  const data = doc.data() || {}
  const uid = cleanString(data.userId || data.uid || data.firebaseUid)
  const dateId = cleanString(data.date || data.dateId)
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

  for (const uid of firebaseUids.filter(Boolean)) {
    const nestedDateDoc = await db.collection('attendance').doc(uid).collection('dates').doc(dateKey).get()
    if (nestedDateDoc.exists) {
      addRow({ uid, dateId: dateKey, ...nestedDateDoc.data() })
    }
  }

  const flatSnapshot = await db.collection('attendance').where('date', '==', dateKey).get()
  for (const doc of flatSnapshot.docs) {
    addRow(normalizeFlatAttendanceDoc(doc))
  }

  return [...rowsByKey.values()]
}

async function syncFirebaseAttendance(prisma, options = {}) {
  const dateKey = cleanString(options.date) || todayInKolkata()
  const users = await prisma.user.findMany({
    where: { firebaseUid: { not: null }, isActive: true },
    select: { id: true, firebaseUid: true },
  })
  const userByFirebaseUid = new Map(users.map(user => [user.firebaseUid, user]))
  const attendance = await readFirebaseAttendance(dateKey, users.map(user => user.firebaseUid))
  const result = { success: true, date: dateKey, read: attendance.length, upserted: 0, skipped: 0 }

  for (const row of attendance) {
    const user = userByFirebaseUid.get(cleanString(row.uid))
    const date = parseCalendarDate(row.date || row.dateId || dateKey)
    if (!user || !date) {
      result.skipped += 1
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

  lastAttendanceSync = { ...result, syncedAt: new Date().toISOString() }
  lastAttendanceSyncError = null
  return result
}

async function syncRecentFirebaseAttendance(prisma) {
  const dates = [todayInKolkata(), todayInKolkata(-1)]
  const results = []
  for (const date of dates) {
    results.push(await syncFirebaseAttendance(prisma, { date }))
  }
  return results
}

async function readFirebaseAnnouncements() {
  initializeFirebase()
  const snapshot = await getFirestore().collection('announcements').get()
  return snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() || {}) }))
}

async function syncFirebaseAnnouncements(prisma, options = {}) {
  const actorId = await getDefaultAnnouncementActorId(prisma, options.actorId)
  const rows = await readFirebaseAnnouncements()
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

  const intervalMs = Math.max(
    30 * 1000,
    Number(process.env.FIREBASE_ATTENDANCE_SYNC_INTERVAL_MS || DEFAULT_ATTENDANCE_INTERVAL_MS),
  )

  const run = async () => {
    if (autoSyncRunning) return
    autoSyncRunning = true
    try {
      const results = await syncRecentFirebaseAttendance(prisma)
      const announcements = await syncFirebaseAnnouncements(prisma)
      const summary = results.map(item => `${item.date}: ${item.upserted}/${item.read}`).join(', ')
      console.log(`Firebase auto-sync complete (attendance ${summary}; announcements ${announcements.upserted}/${announcements.read})`)
    } catch (error) {
      lastAttendanceSyncError = {
        message: error.message || 'Firebase attendance auto-sync failed',
        syncedAt: new Date().toISOString(),
      }
      lastAnnouncementSyncError = lastAttendanceSyncError
      console.error('Firebase attendance auto-sync failed:', error.message || error)
    } finally {
      autoSyncRunning = false
    }
  }

  const firstRunDelay = Math.max(1000, Number(process.env.FIREBASE_ATTENDANCE_SYNC_START_DELAY_MS || 5000))
  const firstRunTimer = setTimeout(() => { void run() }, firstRunDelay)
  const interval = setInterval(() => { void run() }, intervalMs)
  firstRunTimer.unref?.()
  interval.unref?.()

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
  }
}

module.exports = {
  deleteFirebaseAnnouncement,
  getFirebaseAttendanceSyncStatus,
  publishAnnouncementToFirebase,
  startFirebaseAttendanceAutoSync,
  syncFirebaseAttendance,
  syncFirebaseAnnouncements,
}
