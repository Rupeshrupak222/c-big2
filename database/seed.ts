/**
 * Prisma Seed Script
 * Run: npx ts-node database/seed.ts
 * Or add to package.json: "prisma": { "seed": "ts-node database/seed.ts" }
 */
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱  Seeding database...')

  // Admin user
  const adminPassword = await bcrypt.hash('admin123', 10)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@adyapan.com' },
    update: {},
    create: {
      name: 'Admin User',
      email: 'admin@adyapan.com',
      passwordHash: adminPassword,
      role: 'admin',
    },
  })

  // Sample courses
  const courses = await Promise.all([
    prisma.course.upsert({
      where: { id: 'CRS001' },
      update: {},
      create: {
        id: 'CRS001',
        title: 'Full Stack Web Development',
        description: 'Complete MERN stack course',
        price: 50000,
        category: 'Programming',
        duration: '6 months',
        instructor: 'Vikram Singh',
        studentsEnrolled: 156,
        revenueGenerated: 7800000,
      },
    }),
    prisma.course.upsert({
      where: { id: 'CRS002' },
      update: {},
      create: {
        id: 'CRS002',
        title: 'Data Science & Machine Learning',
        description: 'Python-based data science course',
        price: 75000,
        category: 'Data Science',
        duration: '8 months',
        instructor: 'Dr. Anita Rao',
        studentsEnrolled: 89,
        revenueGenerated: 6675000,
      },
    }),
  ])

  console.log(`✅  Seeded admin user: ${admin.email}`)
  console.log(`✅  Seeded ${courses.length} courses`)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
