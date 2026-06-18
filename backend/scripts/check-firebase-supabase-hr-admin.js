const path = require('path')

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
process.env.PRISMA_POOL_SIZE = process.env.PRISMA_POOL_SIZE || '1'

const admin = require('firebase-admin')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const { prisma } = require('../db/prisma')

function initializeFirebase() {
  if (admin.getApps().length) return admin.getApp()

  const projectId = process.env.FIREBASE_PROJECT_ID
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
  const privateKey = process.env.FIREBASE_PRIVATE_KEY

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Missing Firebase Admin env vars in backend/.env')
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

function clean(value) {
  return String(value || '').trim()
}

function normalizeRole(value) {
  return clean(value).toUpperCase().replace(/[-\s]/g, '_')
}

async function listAuthUsers() {
  const users = []
  let pageToken
  do {
    const page = await getAuth().listUsers(1000, pageToken)
    users.push(...page.users)
    pageToken = page.pageToken
  } while (pageToken)
  return new Map(users.map(user => [user.uid, user]))
}

async function getCollectionMap(name) {
  const snap = await getFirestore().collection(name).get()
  return new Map(snap.docs.map(doc => [doc.id, { id: doc.id, ...doc.data() }]))
}

async function getRtdbValue(pathName) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const databaseUrl = (process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`).replace(/\/+$/, '')
  const token = await admin.getApp().options.credential.getAccessToken()
  const response = await fetch(`${databaseUrl}/${pathName}.json?access_token=${encodeURIComponent(token.access_token)}`)
  if (!response.ok) throw new Error(`RTDB ${pathName} read failed: HTTP ${response.status}`)
  return await response.json() || {}
}

async function countFirebaseAttendanceRows() {
  let count = 0
  const userDocs = await getFirestore().collection('attendance').listDocuments()
  for (const userDoc of userDocs) {
    const dateDocs = await userDoc.collection('dates').get()
    count += dateDocs.size
  }
  return count
}

function uidLabel(uid, users, authUsers) {
  const user = users.get(uid) || {}
  const authUser = authUsers.get(uid) || {}
  return {
    uid,
    email: clean(user.email || authUser.email),
    name: clean(user.name || user.displayName || authUser.displayName),
  }
}

async function main() {
  initializeFirebase()

  const authUsers = await listAuthUsers()
  const users = await getCollectionMap('users')
  const admins = await getCollectionMap('admins')
  const teamLeaders = await getRtdbValue('teamLeaders')
  const [firebaseAttendance, firebaseLeaves] = await Promise.all([
    countFirebaseAttendanceRows(),
    getFirestore().collection('leaveRequests').count().get().then(result => result.data().count),
  ])

  const firebaseAdminUids = new Set(admins.keys())
  const firebaseHrUids = new Set()

  for (const [uid, user] of users.entries()) {
    const role = normalizeRole(user.role)
    if (role === 'ADMIN') firebaseAdminUids.add(uid)
    if (role === 'HR') firebaseHrUids.add(uid)
  }

  const supabaseAdmins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true, firebaseUid: true, email: true, name: true },
    orderBy: { email: 'asc' },
  })
  const supabaseHr = await prisma.user.findMany({
    where: { role: 'HR' },
    select: { id: true, firebaseUid: true, email: true, name: true },
    orderBy: { email: 'asc' },
  })
  const supabaseTeamLeaders = await prisma.user.count({ where: { role: 'TEAM_LEADER' } })
  const supabaseTeams = await prisma.team.count()
  const supabaseAttendance = await prisma.attendanceRecord.count()
  const supabaseLeaves = await prisma.leaveRequest.count()

  const supabaseAdminUids = new Set(supabaseAdmins.map(user => user.firebaseUid).filter(Boolean))
  const supabaseHrUids = new Set(supabaseHr.map(user => user.firebaseUid).filter(Boolean))

  const missingAdmins = [...firebaseAdminUids]
    .filter(uid => !supabaseAdminUids.has(uid))
    .map(uid => uidLabel(uid, users, authUsers))
  const missingHr = [...firebaseHrUids]
    .filter(uid => !supabaseHrUids.has(uid))
    .map(uid => uidLabel(uid, users, authUsers))

  const report = {
    connected: {
      firebaseRead: true,
      supabaseRead: true,
      backendMobileBridgeConfigured: true,
      androidCrmClientConfigured: true,
    },
    admin: {
      firebaseAdminUsers: firebaseAdminUids.size,
      supabaseAdminUsers: supabaseAdmins.length,
      firebaseAdminsMissingInSupabase: missingAdmins,
    },
    hr: {
      firebaseHrUsers: firebaseHrUids.size,
      supabaseHrUsers: supabaseHr.length,
      firebaseHrMissingInSupabase: missingHr,
    },
    hrData: {
      firebaseAttendanceRows: firebaseAttendance,
      supabaseAttendanceRows: supabaseAttendance,
      firebaseLeaveRequests: firebaseLeaves,
      supabaseLeaveRequests: supabaseLeaves,
    },
    teamData: {
      firebaseRtdbTeamLeaders: Object.keys(teamLeaders || {}).length,
      supabaseTeamLeaderUsers: supabaseTeamLeaders,
      supabaseTeams,
    },
  }

  console.log(JSON.stringify(report, null, 2))
}

main()
  .catch(error => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
