const path = require('path')
const dotenv = require('dotenv')

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '.env') })

const { prisma } = require('./db/prisma')

async function main() {
  console.log('Starting sales data database cleanup...')
  
  // Delete in correct dependency order
  console.log('1. Cleaning Sale records...')
  const salesCount = await prisma.sale.deleteMany()
  console.log(`Cleared ${salesCount.count} Sale records.`)

  console.log('2. Cleaning Payment records...')
  const paymentsCount = await prisma.payment.deleteMany()
  console.log(`Cleared ${paymentsCount.count} Payment records.`)

  console.log('3. Cleaning Enrollment records...')
  const enrollmentsCount = await prisma.enrollment.deleteMany()
  console.log(`Cleared ${enrollmentsCount.count} Enrollment records.`)

  console.log('4. Cleaning Student records...')
  const studentsCount = await prisma.student.deleteMany()
  console.log(`Cleared ${studentsCount.count} Student records.`)

  console.log('Database cleanup completed successfully!')
}

main()
  .catch((err) => {
    console.error('Cleanup failed:', err)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
