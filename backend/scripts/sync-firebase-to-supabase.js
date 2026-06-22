const path = require('path')
const crypto = require('crypto')

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const admin = require('firebase-admin')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const { prisma } = require('../db/prisma')

const dryRun = !process.argv.includes('--apply')
const skipRtdb = process.argv.includes('--skip-rtdb')
const syncLeadsEnabled = process.argv.includes('--sync-leads')

function initializeFirebase() {
  if (admin.getApps().length) return admin.getApp()

  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY')
  }

  return admin.initializeApp({
    credential: admin.cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }),
    databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`,
  })
}

function cleanString(value) {
  if (value === undefined || value === null) return ''
  return String(value).trim()
}

async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length)
  let nextIndex = 0

  async function runWorker() {
    while (true) {
      const index = nextIndex++
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker()),
  )
  return results
}

function normalizeEmail(value, uid) {
  const email = cleanString(value).toLowerCase()
  return email || `${uid}@firebase.local`
}

function normalizeMobile(value, uid) {
  const digits = cleanString(value).replace(/\D/g, '')
  return digits || `fb${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 18)}`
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
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`)

  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (slash) {
    const day = slash[1].padStart(2, '0')
    const month = slash[2].padStart(2, '0')
    return new Date(`${slash[3]}-${month}-${day}T00:00:00.000Z`)
  }

  const parsed = parseDate(raw)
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

function parseAttendanceDateTime(row, msField, timeFields) {
  const msValue = row[msField]
  if (msValue !== undefined && msValue !== null && Number(msValue)) {
    return new Date(Number(msValue))
  }

  for (const field of timeFields) {
    const value = row[field]
    if (cleanString(value)) return parseDateTime(row.date || row.dateId, value)
  }

  return null
}

function normalizeSelfie(value) {
  const raw = cleanString(value)
  if (!raw) return null
  return raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').replace(/\s/g, '')
}

function mapRole({ uid, firestoreUser, adminUids, teamLeaderByUserId }) {
  const rawRole = cleanString(firestoreUser.role).toUpperCase().replace(/[-\s]/g, '_')
  if (rawRole === 'HR') return 'HR'
  if (rawRole === 'ADMIN' || adminUids.has(uid)) return 'ADMIN'
  if (rawRole === 'TEAM_LEADER' || rawRole === 'TEAMLEADER' || teamLeaderByUserId.has(uid)) return 'TEAM_LEADER'
  return 'SALES_MEMBER'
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

function mapLeaveStatus(status) {
  const raw = cleanString(status).toUpperCase()
  if (raw === 'APPROVED') return 'APPROVED'
  if (raw === 'REJECTED') return 'REJECTED'
  if (raw === 'CANCELLED' || raw === 'CANCELED') return 'CANCELLED'
  return 'PENDING'
}

function mapLeaveType(value) {
  const raw = cleanString(value).toUpperCase()
  if (raw.includes('SICK')) return 'SICK'
  if (raw.includes('CASUAL')) return 'CASUAL'
  if (raw.includes('HALF')) return 'CASUAL'
  if (raw.includes('LOP') || raw.includes('UNPAID') || raw.includes('LOSS')) return 'UNPAID'
  return raw || 'CASUAL'
}

function mapCrmLeadStatus(status, salesDone) {
  const raw = cleanString(status).toUpperCase().replace(/[-\s]+/g, '_')
  if (salesDone) return 'CONVERTED'
  if (raw === 'INTERESTED' || raw === 'HOT') return 'INTERESTED'
  if (raw === 'CONNECTED' || raw === 'CONTACTED' || raw === 'CALLED') return 'CONNECTED'
  if (raw === 'DEMO' || raw === 'DEMO_SCHEDULED') return 'DEMO_SCHEDULED'
  if (raw === 'CONVERTED' || raw === 'SOLD' || raw === 'SALES_DONE' || raw === 'SALE_DONE') return 'CONVERTED'
  if (raw === 'LOST' || raw === 'NOT_INTERESTED' || raw === 'NOT_CONNECTED' || raw === 'WRONG_NUMBER' || raw === 'BUSY') return 'LOST'
  return 'NEW'
}

async function listAllAuthUsers() {
  const users = []
  let pageToken
  do {
    const page = await getAuth().listUsers(1000, pageToken)
    users.push(...page.users)
    pageToken = page.pageToken
  } while (pageToken)
  return new Map(users.map(user => [user.uid, user]))
}

async function getCollectionMap(collectionName) {
  const snapshot = await getFirestore().collection(collectionName).get()
  return new Map(snapshot.docs.map(doc => [doc.id, { id: doc.id, ...doc.data() }]))
}

async function getRtdbValue(pathName) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const databaseUrl = (process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`).replace(/\/+$/, '')
  const token = await admin.getApp().options.credential.getAccessToken()
  const response = await fetch(`${databaseUrl}/${pathName}.json?access_token=${encodeURIComponent(token.access_token)}`)
  if (!response.ok) {
    throw new Error(`RTDB ${pathName} read failed: HTTP ${response.status}`)
  }
  return await response.json() || {}
}

async function loadFirebaseData() {
  console.log('Reading Firebase Auth users...')
  const authUsers = await listAllAuthUsers()
  console.log(`Read Firebase Auth users: ${authUsers.size}`)

  console.log('Reading Firestore users...')
  const users = await getCollectionMap('users')
  console.log(`Read Firestore users: ${users.size}`)

  console.log('Reading Firestore admins...')
  const admins = await getCollectionMap('admins')
  console.log(`Read Firestore admins: ${admins.size}`)

  console.log('Reading Firestore leave requests...')
  const leaveSnapshot = await getFirestore().collection('leaveRequests').get()
  console.log(`Read Firestore leave requests: ${leaveSnapshot.size}`)

  let teamLeadersRaw = {}
  let rtdbUsersRaw = {}
  let rtdbLeadsRaw = {}
  if (skipRtdb) {
    console.log('Skipping RTDB reads (--skip-rtdb).')
  } else {
    console.log('Reading RTDB teamLeaders...')
    teamLeadersRaw = await getRtdbValue('teamLeaders')
    console.log(`Read RTDB teamLeaders: ${Object.keys(teamLeadersRaw || {}).length}`)

    console.log('Reading RTDB users...')
    rtdbUsersRaw = await getRtdbValue('users')
    console.log(`Read RTDB users: ${Object.keys(rtdbUsersRaw || {}).length}`)

    if (syncLeadsEnabled) {
      console.log('Reading RTDB leads...')
      rtdbLeadsRaw = await getRtdbValue('rtdb_leads')
      console.log(`Read RTDB lead owner nodes: ${Object.keys(rtdbLeadsRaw || {}).length}`)
    }
  }

  const adminUids = new Set(admins.keys())
  const teamLeaders = Object.entries(teamLeadersRaw || {}).map(([id, value]) => ({
    id,
    ...(value || {}),
  }))
  const teamLeaderByUserId = new Map(
    teamLeaders
      .filter(tl => cleanString(tl.userId))
      .map(tl => [cleanString(tl.userId), tl]),
  )

  for (const [uid, rtdbUser] of Object.entries(rtdbUsersRaw || {})) {
    const existing = users.get(uid) || { id: uid }
    users.set(uid, { ...existing, ...(rtdbUser || {}) })
  }

  for (const [uid, authUser] of authUsers.entries()) {
    if (!users.has(uid)) {
      users.set(uid, {
        id: uid,
        name: authUser.displayName || authUser.email?.split('@')[0] || 'Employee',
        email: authUser.email || '',
        phone: authUser.phoneNumber || '',
      })
    }
  }

  console.log('Reading Firestore attendance...')
  const attendanceUserDocs = await getFirestore().collection('attendance').listDocuments()
  const attendanceByUser = await mapWithConcurrency(attendanceUserDocs, 8, async userDoc => {
    const dateDocs = await userDoc.collection('dates').get()
    return dateDocs.docs.map(dateDoc => ({ uid: userDoc.id, dateId: dateDoc.id, ...dateDoc.data() }))
  })
  const attendance = attendanceByUser.flat()
  console.log(`Read Firestore attendance rows: ${attendance.length}`)

  const leaves = leaveSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  const leads = []

  if (syncLeadsEnabled) {
    console.log('Reading Firestore leads...')
    const leadsSnapshot = await getFirestore().collection('leads').get()
    for (const doc of leadsSnapshot.docs) {
      leads.push({ id: doc.id, ...(doc.data() || {}) })
    }
    console.log(`Read Firestore leads: ${leadsSnapshot.size}`)

    for (const [uid, userLeads] of Object.entries(rtdbLeadsRaw || {})) {
      for (const [id, lead] of Object.entries(userLeads || {})) {
        leads.push({ id, userId: uid, ...(lead || {}) })
      }
    }
    console.log(`Merged Firebase leads: ${leads.length}`)
  }

  return {
    authUsers,
    users,
    adminUids,
    teamLeaders,
    teamLeaderByUserId,
    attendance,
    leaves,
    leads,
  }
}

async function ensureUser(uid, firebaseUser, context) {
  const authUser = context.authUsers.get(uid)
  const teamLeader = context.teamLeaderByUserId.get(uid)
  const email = normalizeEmail(firebaseUser.email || authUser?.email, uid)
  const mobile = normalizeMobile(
    firebaseUser.mobile || firebaseUser.phone || firebaseUser.phoneNumber || authUser?.phoneNumber,
    uid,
  )
  const role = mapRole({
    uid,
    firestoreUser: firebaseUser,
    adminUids: context.adminUids,
    teamLeaderByUserId: context.teamLeaderByUserId,
  })
  const name = cleanString(firebaseUser.displayName || firebaseUser.name || authUser?.displayName || email.split('@')[0])
  const employeeId = cleanString(firebaseUser.employeeId)
  const designation = cleanString(firebaseUser.designation || (role === 'TEAM_LEADER' ? 'Team Leader' : role))
  const department = cleanString(firebaseUser.department || firebaseUser.specialization || designation || 'General')
  const joiningDate = parseCalendarDate(firebaseUser.dateOfJoining || firebaseUser.joiningDate)

  let existing = await prisma.user.findFirst({
    where: {
      OR: [
        { firebaseUid: uid },
        { email },
      ],
    },
    select: { id: true },
  })

  if (!existing) {
    const mobileOwner = await prisma.user.findUnique({ where: { mobile }, select: { id: true } }).catch(() => null)
    if (mobileOwner) existing = mobileOwner
  }

  if (dryRun) {
    return {
      id: existing?.id || `dry_${uid}`,
      role,
      created: !existing,
    }
  }

  const userData = {
    name,
    email,
    mobile,
    firebaseUid: uid,
    employeeId: employeeId || null,
    designation: designation || null,
    specialization: department || null,
    joiningDate,
    role,
    isActive: true,
  }

  const user = existing
    ? await prisma.user.update({ where: { id: existing.id }, data: userData })
    : await prisma.user.create({ data: userData })

  if (role !== 'ADMIN' && role !== 'HR') {
    await prisma.employeeProfile.upsert({
      where: { userId: user.id },
      create: {
        id: crypto.randomUUID(),
        userId: user.id,
        department,
        employmentType: 'FULL_TIME',
        notes: teamLeader?.sheetUrl ? `Firebase TL sheet: ${teamLeader.sheetUrl}` : null,
        updatedAt: new Date(),
      },
      update: {
        department,
        notes: teamLeader?.sheetUrl ? `Firebase TL sheet: ${teamLeader.sheetUrl}` : undefined,
        updatedAt: new Date(),
      },
    })
  }

  return { id: user.id, role, created: !existing }
}

async function syncUsers(context) {
  const result = { created: 0, updated: 0, byUid: new Map() }

  const users = await mapWithConcurrency(
    Array.from(context.users.entries()),
    8,
    async ([uid, firebaseUser]) => ({ uid, synced: await ensureUser(uid, firebaseUser, context) }),
  )

  for (const { uid, synced } of users) {
    result.byUid.set(uid, synced)
    if (synced.created) result.created += 1
    else result.updated += 1
  }

  return result
}

async function syncTeams(context, userMap) {
  const result = { createdOrUpdated: 0, assignedMembers: 0, skipped: 0 }

  for (const teamLeader of context.teamLeaders) {
    const tlUserId = cleanString(teamLeader.userId)
    const syncedLeader = userMap.get(tlUserId)
    if (!tlUserId || !syncedLeader) {
      result.skipped += 1
      continue
    }

    if (!dryRun) {
      const team = await prisma.team.upsert({
        where: { teamLeaderId: syncedLeader.id },
        create: {
          id: crypto.randomUUID(),
          name: cleanString(teamLeader.name) || 'Team',
          teamLeaderId: syncedLeader.id,
          updatedAt: new Date(),
        },
        update: {
          name: cleanString(teamLeader.name) || 'Team',
          updatedAt: new Date(),
        },
      })

      for (const [uid, firebaseUser] of context.users.entries()) {
        const assignedTlId = cleanString(firebaseUser.teamLeaderId)
        const syncedUser = userMap.get(uid)
        if (assignedTlId === teamLeader.id && syncedUser && syncedUser.id !== syncedLeader.id) {
          await prisma.user.update({
            where: { id: syncedUser.id },
            data: { teamId: team.id },
          })
          result.assignedMembers += 1
        }
      }
    }

    result.createdOrUpdated += 1
  }

  return result
}

async function syncAttendance(context, userMap) {
  const result = { upserted: 0, skipped: 0 }

  const rows = await mapWithConcurrency(context.attendance, 8, async row => {
    const syncedUser = userMap.get(row.uid)
    const date = parseCalendarDate(row.date || row.dateId)
    if (!syncedUser || !date) {
      return { upserted: 0, skipped: 1 }
    }

    const checkIn = parseAttendanceDateTime(row, 'punchInMs', ['checkIn', 'punchInTime'])
    const checkOut = parseAttendanceDateTime(row, 'punchOutMs', ['checkOut', 'punchOutTime'])
    const workMinutes = checkIn && checkOut ? Math.max(0, Math.round((checkOut - checkIn) / 60000)) : 0
    const status = mapAttendanceStatus(row.status, row.isLate)
    const notes = cleanString(row.lateReason || row.earlyLeaveTime && `Early leave: ${row.earlyLeaveTime}`) || null
    const checkInSelfie = normalizeSelfie(row.checkInSelfie || row.loginImage || row.loginSelfie)
    const checkOutSelfie = normalizeSelfie(row.checkOutSelfie || row.logoutImage || row.logoutSelfie)

    if (!dryRun) {
      await prisma.attendanceRecord.upsert({
        where: { userId_date: { userId: syncedUser.id, date } },
        create: {
          id: crypto.randomUUID(),
          userId: syncedUser.id,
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
    }

    return { upserted: 1, skipped: 0 }
  })

  for (const row of rows) {
    result.upserted += row.upserted
    result.skipped += row.skipped
  }

  return result
}

async function syncLeaves(context, userMap) {
  const result = { created: 0, updated: 0, skipped: 0 }

  const rows = await mapWithConcurrency(context.leaves, 8, async row => {
    const syncedUser = userMap.get(row.uid)
    const startDate = parseCalendarDate(row.fromDate || row.startDate)
    const endDate = parseCalendarDate(row.toDate || row.endDate) || startDate
    if (!syncedUser || !startDate || !endDate) {
      return { created: 0, updated: 0, skipped: 1 }
    }

    const existing = await prisma.leaveRequest.findFirst({
      where: {
        userId: syncedUser.id,
        startDate,
        endDate,
        leaveType: mapLeaveType(row.leaveType),
      },
      select: { id: true },
    })

    const totalDays = Math.max(1, Math.round((endDate - startDate) / 86400000) + 1)
    const data = {
      userId: syncedUser.id,
      leaveType: mapLeaveType(row.leaveType),
      startDate,
      endDate,
      totalDays,
      reason: cleanString(row.reason) || 'Imported from Firebase',
      status: mapLeaveStatus(row.status),
      reviewNote: cleanString(row.reviewNote) || null,
      reviewedAt: parseDate(row.reviewedAt),
      updatedAt: new Date(),
    }

    if (!dryRun) {
      if (existing) await prisma.leaveRequest.update({ where: { id: existing.id }, data })
      else await prisma.leaveRequest.create({ data: { id: crypto.randomUUID(), ...data } })
    }

    return existing
      ? { created: 0, updated: 1, skipped: 0 }
      : { created: 1, updated: 0, skipped: 0 }
  })

  for (const row of rows) {
    result.created += row.created
    result.updated += row.updated
    result.skipped += row.skipped
  }

  return result
}

async function syncLeads(context, userMap) {
  const result = { created: 0, updated: 0, skipped: 0 }

  for (const row of context.leads) {
    const uid = cleanString(row.userId || row.calledBy || row.uid)
    const syncedUser = userMap.get(uid)
    const mobile = cleanString(row.mobile || row.phone).replace(/\D/g, '')
    if (!syncedUser || !mobile) {
      result.skipped += 1
      continue
    }

    const name = cleanString(row.name) || 'Unknown'
    const status = mapCrmLeadStatus(row.status, row.salesDone === true)
    const createdAt = parseDate(row.calledAt) || parseDate(row.updatedAt) || new Date()
    const existing = await prisma.lead.findFirst({
      where: {
        mobile,
        assignedToId: syncedUser.id,
      },
      select: { id: true },
    })

    const data = {
      name,
      email: cleanString(row.email) || null,
      mobile,
      source: cleanString(row.source) || 'leaddialer',
      status,
      assignedToId: syncedUser.id,
      createdAt,
      updatedAt: new Date(),
    }

    if (!dryRun) {
      if (existing) await prisma.lead.update({ where: { id: existing.id }, data })
      else await prisma.lead.create({ data })
    }

    if (existing) result.updated += 1
    else result.created += 1
  }

  return result
}

async function main() {
  console.log('Starting Firebase to Supabase sync...')
  initializeFirebase()
  console.log('Firebase Admin initialized.')
  const context = await loadFirebaseData()

  console.log(`Mode: ${dryRun ? 'dry-run' : 'apply'}`)
  console.log(`Firebase users/auth merged: ${context.users.size}`)
  console.log(`Firebase admins: ${context.adminUids.size}`)
  console.log(`Firebase team leaders: ${context.teamLeaders.length}`)
  console.log(`Firebase attendance rows: ${context.attendance.length}`)
  console.log(`Firebase leave requests: ${context.leaves.length}`)
  if (syncLeadsEnabled) console.log(`Firebase leads: ${context.leads.length}`)

  const users = await syncUsers(context)
  const teams = await syncTeams(context, users.byUid)
  const attendance = await syncAttendance(context, users.byUid)
  const leaves = await syncLeaves(context, users.byUid)
  const leads = syncLeadsEnabled ? await syncLeads(context, users.byUid) : { skipped: 'run with --sync-leads to import Firebase leads' }

  console.log('Sync plan/result:')
  console.log(JSON.stringify({
    users: { created: users.created, updated: users.updated },
    teams,
    attendance,
    leaves,
    leads,
  }, null, 2))

  if (dryRun) {
    console.log('Dry run only. Re-run with --apply to write into Supabase/Postgres.')
  }
}

main()
  .catch(error => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
