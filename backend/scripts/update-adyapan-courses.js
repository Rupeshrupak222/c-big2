const path = require('path')
const { PrismaClient } = require('@prisma/client')
const { buildAdyapanCourseCatalog } = require('./adyapan-course-catalog')

require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

async function main() {
  const courses = buildAdyapanCourseCatalog()
  let created = 0
  let updated = 0

  for (const course of courses) {
    const existing = await prisma.course.findFirst({
      where: {
        name: course.name,
        category: course.category,
      },
      select: { id: true },
    })

    if (existing) {
      await prisma.course.update({
        where: { id: existing.id },
        data: course,
      })
      updated += 1
    } else {
      await prisma.course.create({ data: course })
      created += 1
    }
  }

  console.log(`Adyapan courses synced. Created: ${created}. Updated: ${updated}. Total: ${courses.length}.`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
