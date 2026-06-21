/**
 * delete-test-students.js
 *
 * Deletes the specific test/dummy student records visible in the screenshot.
 * Removes Enrollment, Sale, Payment rows first (FK cascade), then the Student.
 *
 * Usage:
 *   node scripts/delete-test-students.js            (dry run — shows what will be deleted)
 *   node scripts/delete-test-students.js --confirm  (actually deletes)
 */

const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const CONFIRM = process.argv.includes('--confirm')

// Identifiers from the screenshot — matched by email or mobile
const TARGET_EMAILS = [
  'g@gmail.com',
  'vbb@gmail.com',
  'bb@gmail.com',
  'support@adyapan.com',
  'atr@gmail.com',
  'rupesh@gmail.com',
  '7896541230@student.adyapan.local',
]

const TARGET_MOBILES = [
  '848149855',
  '8292244770',
  '7410187458',
  '8179124566',
  '8007345286',
  '8292244709',
  '7896541230',
]

async function main() {
  // Find matching students
  const students = await prisma.student.findMany({
    where: {
      OR: [
        { email: { in: TARGET_EMAILS } },
        { mobile: { in: TARGET_MOBILES } },
      ],
    },
    include: {
      enrollments: { include: { payments: true, Sale: true } },
    },
  })

  if (students.length === 0) {
    console.log('✅ No matching students found — already deleted or not in DB.')
    return
  }

  console.log(`\nFound ${students.length} student(s) to delete:\n`)
  for (const s of students) {
    console.log(`  • ${s.name} | ${s.email} | ${s.mobile}`)
    console.log(`    Enrollments: ${s.enrollments.length}`)
    for (const e of s.enrollments) {
      console.log(`      - Enrollment ${e.id} | Payments: ${e.payments.length} | Sales: ${e.Sale.length}`)
    }
  }

  if (!CONFIRM) {
    console.log('\n⚠️  DRY RUN — no data deleted. Run with --confirm to delete.\n')
    return
  }

  console.log('\n🗑️  Deleting...\n')

  for (const student of students) {
    for (const enrollment of student.enrollments) {
      // Delete Sale rows (references Payment via paymentId unique)
      if (enrollment.Sale.length > 0) {
        await prisma.sale.deleteMany({ where: { enrollmentId: enrollment.id } })
        console.log(`  Deleted ${enrollment.Sale.length} sale(s) for enrollment ${enrollment.id}`)
      }
      // Delete Payment rows
      if (enrollment.payments.length > 0) {
        await prisma.payment.deleteMany({ where: { enrollmentId: enrollment.id } })
        console.log(`  Deleted ${enrollment.payments.length} payment(s) for enrollment ${enrollment.id}`)
      }
    }

    // Delete Enrollments
    if (student.enrollments.length > 0) {
      await prisma.enrollment.deleteMany({ where: { studentId: student.id } })
      console.log(`  Deleted ${student.enrollments.length} enrollment(s) for ${student.name}`)
    }

    // Delete the Lead that was converted from this student (if any)
    if (student.createdFromLeadId) {
      await prisma.lead.update({
        where: { id: student.createdFromLeadId },
        data: { status: 'LOST' },
      }).catch(() => {})
    }

    // Delete Student
    await prisma.student.delete({ where: { id: student.id } })
    console.log(`  ✅ Deleted student: ${student.name} (${student.email})`)
  }

  console.log(`\n✅ Done. Deleted ${students.length} test student(s).\n`)
}

main()
  .catch(err => {
    console.error('❌ Error:', err.message || err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
