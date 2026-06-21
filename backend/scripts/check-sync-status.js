const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { prisma } = require('../db/prisma')
const { hasFirebaseConfig, getFirebaseAttendanceSyncStatus } = require('../services/firebase-sync-service')

async function main() {
  console.log('\n========== FIREBASE CONFIG ==========')
  const fbConfigured = Boolean(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  )
  console.log('Firebase Configured :', fbConfigured)
  console.log('Project ID          :', process.env.FIREBASE_PROJECT_ID || 'MISSING')
  console.log('Client Email        :', process.env.FIREBASE_CLIENT_EMAIL || 'MISSING')
  console.log('Private Key         :', process.env.FIREBASE_PRIVATE_KEY ? 'SET ✓' : 'MISSING ✗')

  const syncStatus = getFirebaseAttendanceSyncStatus()
  console.log('\n========== SYNC STATUS ==========')
  console.log('Auto-sync Enabled   :', syncStatus.enabled)
  console.log('Currently Running   :', syncStatus.running)
  console.log('Last Attendance Sync:', syncStatus.lastSync ? JSON.stringify(syncStatus.lastSync) : 'Never')
  console.log('Last Attendance Err :', syncStatus.lastError || 'None')
  console.log('Last Leads Sync     :', syncStatus.leads?.lastSync ? JSON.stringify(syncStatus.leads.lastSync) : 'Never')
  console.log('Last Announcement   :', syncStatus.announcements?.lastSync ? JSON.stringify(syncStatus.announcements.lastSync) : 'Never')

  console.log('\n========== SUPABASE DATA COUNTS ==========')
  const [
    totalLeads,
    newLeads,
    connectedLeads,
    interestedLeads,
    convertedLeads,
    lostLeads,
    totalUsers,
    activeUsers,
    usersWithFirebaseUid,
    attendanceRows,
    totalStudents,
    totalSales,
    totalEnrollments,
    announcements,
  ] = await Promise.all([
    prisma.lead.count(),
    prisma.lead.count({ where: { status: 'NEW' } }),
    prisma.lead.count({ where: { status: 'CONNECTED' } }),
    prisma.lead.count({ where: { status: 'INTERESTED' } }),
    prisma.lead.count({ where: { status: 'CONVERTED' } }),
    prisma.lead.count({ where: { status: 'LOST' } }),
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { firebaseUid: { not: null } } }),
    prisma.attendanceRecord.count(),
    prisma.student.count(),
    prisma.sale.count(),
    prisma.enrollment.count(),
    prisma.announcement.count(),
  ])

  console.log('Leads — Total       :', totalLeads)
  console.log('Leads — New         :', newLeads)
  console.log('Leads — Connected   :', connectedLeads)
  console.log('Leads — Interested  :', interestedLeads)
  console.log('Leads — Converted   :', convertedLeads)
  console.log('Leads — Lost        :', lostLeads)
  console.log('Users — Total       :', totalUsers)
  console.log('Users — Active      :', activeUsers)
  console.log('Users — Firebase UID:', usersWithFirebaseUid, '(synced from Firebase)')
  console.log('Attendance Records  :', attendanceRows)
  console.log('Students            :', totalStudents)
  console.log('Sales               :', totalSales)
  console.log('Enrollments         :', totalEnrollments)
  console.log('Announcements       :', announcements)

  // Check most recent lead
  const latestLead = await prisma.lead.findFirst({ orderBy: { createdAt: 'desc' }, select: { name: true, mobile: true, status: true, source: true, createdAt: true } })
  console.log('\n========== LATEST LEAD ==========')
  if (latestLead) {
    console.log('Name   :', latestLead.name)
    console.log('Mobile :', latestLead.mobile)
    console.log('Status :', latestLead.status)
    console.log('Source :', latestLead.source)
    console.log('Created:', latestLead.createdAt)
  } else {
    console.log('No leads found')
  }

  // Check most recent attendance
  const latestAttendance = await prisma.attendanceRecord.findFirst({ orderBy: { date: 'desc' }, select: { userId: true, date: true, status: true, checkIn: true } })
  console.log('\n========== LATEST ATTENDANCE ==========')
  if (latestAttendance) {
    console.log('User   :', latestAttendance.userId)
    console.log('Date   :', latestAttendance.date)
    console.log('Status :', latestAttendance.status)
    console.log('CheckIn:', latestAttendance.checkIn)
  } else {
    console.log('No attendance records found')
  }
}

main()
  .catch(e => console.error('\nERROR:', e.message))
  .finally(() => prisma.$disconnect())
