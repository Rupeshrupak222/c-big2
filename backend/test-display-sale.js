/**
 * Test script: Creates a temporary sale to trigger the SALE_CREATED event on displays.
 * Run: node test-display-sale.js
 * After testing, run: node test-display-sale.js --cleanup
 */
const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const TEST_MARKER = 'DISPLAY_TEST_SALE'

async function createTestSale() {
  // Find Gaurav (salesperson)
  const gaurav = await prisma.user.findFirst({
    where: {
      name: { contains: 'Gaurav', mode: 'insensitive' },
      role: 'SALES_MEMBER',
    },
    include: { team: { include: { teamLeader: true } } },
  })

  if (!gaurav) {
    // Try finding gaurav as any role
    const gauravAny = await prisma.user.findFirst({
      where: { name: { contains: 'Gaurav', mode: 'insensitive' } },
      include: { team: { include: { teamLeader: true } } },
    })
    if (gauravAny) {
      console.log(`Found Gaurav as ${gauravAny.role}:`, gauravAny.name, '| Team:', gauravAny.team?.name)
    } else {
      console.log('No user named Gaurav found. Available sales members:')
      const members = await prisma.user.findMany({
        where: { role: 'SALES_MEMBER', isActive: true },
        select: { id: true, name: true, teamId: true },
        take: 10,
      })
      members.forEach(m => console.log(` - ${m.name} (${m.id})`))
    }
    return
  }

  console.log(`Found: ${gaurav.name} | Team: ${gaurav.team?.name} | TL: ${gaurav.team?.teamLeader?.name}`)

  // Find a course
  const course = await prisma.course.findFirst({ where: { isActive: true } })
  if (!course) { console.log('No active course found'); return }

  // Create a test student
  const testStudent = await prisma.student.create({
    data: {
      name: 'Test Display Student',
      email: `test-display-${Date.now()}@test.com`,
      mobile: `99999${Date.now().toString().slice(-5)}`,
    },
  })
  console.log(`Created test student: ${testStudent.id}`)

  // Create a test enrollment
  const now = new Date()
  const endDate = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000)
  const testEnrollment = await prisma.enrollment.create({
    data: {
      studentId: testStudent.id,
      courseId: course.id,
      salespersonId: gaurav.id,
      teamId: gaurav.teamId,
      totalCourseFee: 25000,
      paidAmount: 25000,
      pendingAmount: 0,
      discount: 0,
      paymentStatus: 'PAID',
      isDraft: false,
      courseStartDate: now,
      courseEndDate: endDate,
      courseDurationDays: 90,
      accessValidTill: endDate,
    },
  })
  console.log(`Created test enrollment: ${testEnrollment.id}`)

  // Create a test payment
  const testPayment = await prisma.payment.create({
    data: {
      enrollmentId: testEnrollment.id,
      studentId: testStudent.id,
      courseId: course.id,
      salespersonId: gaurav.id,
      teamId: gaurav.teamId,
      amountPaid: 25000,
      paymentMode: 'UPI',
      paymentStatus: 'PAID',
      dueAmount: 0,
      paidAt: now,
    },
  })
  console.log(`Created test payment: ${testPayment.id}`)

  // Create the sale record
  const testSale = await prisma.sale.create({
    data: {
      enrollmentId: testEnrollment.id,
      studentId: testStudent.id,
      courseId: course.id,
      salespersonId: gaurav.id,
      teamId: gaurav.teamId,
      amount: 25000,
      saleStatus: 'SUCCESS',
      paymentId: testPayment.id,
    },
  })
  console.log(`Created test sale: ${testSale.id}`)

  // Now emit the SALE_CREATED event via Socket.IO
  const { io: ioClient } = require('socket.io-client')
  // We can't emit from outside the server process, so let's use an HTTP call to trigger it
  // Instead, let's directly call the backend's display endpoint to emit
  const http = require('http')

  const salePayload = JSON.stringify({
    studentName: testStudent.name,
    executiveName: gaurav.name,
    tlName: gaurav.team?.teamLeader?.name || 'Sakshi',
    course: course.name,
    amount: 25000,
    paymentTime: now.toISOString(),
  })

  // Call a custom test endpoint — but since we don't have one, let's emit directly
  // Actually, the simplest way is to use socket.io-client to connect as a display and
  // then have another connection emit. But the emit only happens from the server.
  // 
  // The best approach: just tell the user the sale is created and they should
  // trigger a manual payment via the CRM to see the celebration.
  // 
  // OR: we create a tiny test endpoint. Let's just store the IDs for cleanup.

  // Store test IDs for cleanup
  const fs = require('fs')
  fs.writeFileSync(path.join(__dirname, '.test-display-ids.json'), JSON.stringify({
    saleId: testSale.id,
    paymentId: testPayment.id,
    enrollmentId: testEnrollment.id,
    studentId: testStudent.id,
  }, null, 2))

  console.log('\n✅ Test sale created successfully!')
  console.log(`   Student: Test Display Student`)
  console.log(`   Executive: ${gaurav.name}`)
  console.log(`   Team: ${gaurav.team?.name || 'N/A'}`)
  console.log(`   TL: ${gaurav.team?.teamLeader?.name || 'N/A'}`)
  console.log(`   Course: ${course.name}`)
  console.log(`   Amount: ₹25,000`)
  console.log('\n📺 The display should now show updated data on next refresh (within 60s).')
  console.log('   To trigger the CELEBRATION OVERLAY, record a new manual payment via the CRM.')
  console.log('\n🧹 To clean up: node test-display-sale.js --cleanup')
}

async function cleanup() {
  const fs = require('fs')
  const idsPath = path.join(__dirname, '.test-display-ids.json')

  if (!fs.existsSync(idsPath)) {
    console.log('No test data to clean up (.test-display-ids.json not found)')
    return
  }

  const ids = JSON.parse(fs.readFileSync(idsPath, 'utf8'))
  console.log('Cleaning up test data...')

  try {
    if (ids.saleId) {
      await prisma.sale.delete({ where: { id: ids.saleId } })
      console.log(`  Deleted sale: ${ids.saleId}`)
    }
    if (ids.paymentId) {
      await prisma.payment.delete({ where: { id: ids.paymentId } })
      console.log(`  Deleted payment: ${ids.paymentId}`)
    }
    if (ids.enrollmentId) {
      await prisma.enrollment.delete({ where: { id: ids.enrollmentId } })
      console.log(`  Deleted enrollment: ${ids.enrollmentId}`)
    }
    if (ids.studentId) {
      await prisma.student.delete({ where: { id: ids.studentId } })
      console.log(`  Deleted student: ${ids.studentId}`)
    }

    fs.unlinkSync(idsPath)
    console.log('\n✅ All test data cleaned up successfully!')
  } catch (err) {
    console.error('Cleanup error:', err.message)
  }
}

async function main() {
  try {
    if (process.argv.includes('--cleanup')) {
      await cleanup()
    } else {
      await createTestSale()
    }
  } finally {
    await prisma.$disconnect()
  }
}

main()
