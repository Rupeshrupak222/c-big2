const { prisma } = require('../db/prisma')
const path = require('path')

const fixTeamLeaders = process.argv.includes('--fix-team-leaders')
const syncFirebaseTeamLeaders = process.argv.includes('--sync-firebase-teamleaders')

function clean(value) {
  return String(value || '').trim()
}

async function syncFirebase(teamRows) {
  require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
  const admin = require('firebase-admin')
  const { getDatabase } = require('firebase-admin/database')

  if (!admin.getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL
    const privateKey = process.env.FIREBASE_PRIVATE_KEY
    if (!projectId || !clientEmail || !privateKey) {
      throw new Error('Missing Firebase Admin env vars in backend/.env')
    }
    admin.initializeApp({
      credential: admin.cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, '\n'),
      }),
      databaseURL: process.env.FIREBASE_DATABASE_URL || `https://${projectId}-default-rtdb.firebaseio.com`,
    })
  }

  const db = getDatabase()
  const beforeSnapshot = await db.ref('teamLeaders').get()
  const existing = beforeSnapshot.exists() ? beforeSnapshot.val() : {}
  const existingByUserId = new Map()
  for (const [key, value] of Object.entries(existing || {})) {
    const userId = clean(value?.userId)
    if (userId && !existingByUserId.has(userId)) existingByUserId.set(userId, { key, value })
  }

  const next = {}
  const usedKeys = new Set()
  for (const team of teamRows) {
    const firebaseUserId = clean(team.teamLeader.firebaseUid || team.teamLeader.id)
    const existingNode = existingByUserId.get(firebaseUserId)
    const key = existingNode && !usedKeys.has(existingNode.key) ? existingNode.key : team.id
    usedKeys.add(key)
    next[key] = {
      ...(existingNode?.value || {}),
      id: key,
      name: clean(team.name || team.teamLeader.name || 'Team'),
      userId: firebaseUserId,
      email: clean(team.teamLeader.email),
      crmTeamId: team.id,
      crmUserId: team.teamLeader.id,
      teamLeaderName: clean(team.teamLeader.name),
      updatedAt: new Date().toISOString(),
    }
  }

  await db.ref('teamLeaders').set(next)
  return { before: Object.keys(existing || {}).length, after: Object.keys(next).length }
}

async function main() {
  const roles = await prisma.user.groupBy({ by: ['role'], _count: true })
  const attendance = await prisma.attendanceRecord.count()
  const leaves = await prisma.leaveRequest.count()
  const leads = await prisma.lead.count()
  const teams = await prisma.team.count()
  const firebaseLinked = await prisma.user.count({ where: { firebaseUid: { not: null } } })
  const teamRows = await prisma.team.findMany({
    include: { teamLeader: { select: { id: true, name: true, email: true, role: true, firebaseUid: true } } },
    orderBy: { name: 'asc' },
  })
  const needsPromotion = teamRows
    .map(team => team.teamLeader)
    .filter(user => user && user.role !== 'TEAM_LEADER')
  let promotedTeamLeaderUsers = 0
  if (fixTeamLeaders && needsPromotion.length) {
    const update = await prisma.user.updateMany({
      where: { id: { in: needsPromotion.map(user => user.id) } },
      data: { role: 'TEAM_LEADER' },
    })
    promotedTeamLeaderUsers = update.count
    for (const team of teamRows) {
      if (needsPromotion.some(user => user.id === team.teamLeader.id)) team.teamLeader.role = 'TEAM_LEADER'
    }
  }
  const firebaseTeamLeaderSync = syncFirebaseTeamLeaders ? await syncFirebase(teamRows) : null

  console.log(JSON.stringify({
    roles,
    firebaseLinked,
    teams,
    leads,
    attendance,
    leaves,
    promotedTeamLeaderUsers,
    firebaseTeamLeaderSync,
    teamRows: teamRows.map(team => ({
      id: team.id,
      name: team.name,
      teamLeaderId: team.teamLeaderId,
      teamLeaderName: team.teamLeader?.name || null,
      teamLeaderRole: team.teamLeader?.role || null,
      firebaseUid: team.teamLeader?.firebaseUid || null,
    })),
  }, null, 2))
}

main()
  .catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
