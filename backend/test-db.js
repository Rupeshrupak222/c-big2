const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    const result = await prisma.$queryRawUnsafe('SELECT 1 as test')
    console.log('✓ Database connected successfully:', result)
  } catch (error) {
    console.error('✗ Database connection failed:', error.message)
  } finally {
    await prisma.$disconnect()
  }
}

main()
