const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()
const migrationName = '20260614170000_add_hr_operations'
const migrationPath = path.resolve(__dirname, '..', '..', 'prisma', 'migrations', migrationName, 'migration.sql')

async function main() {
  const existing = await prisma.$queryRawUnsafe(
    'SELECT migration_name FROM "_prisma_migrations" WHERE migration_name = $1 LIMIT 1',
    migrationName,
  )

  if (existing.length > 0) {
    console.log(`${migrationName} is already recorded as applied.`)
    return
  }

  const checksum = crypto.createHash('sha256').update(fs.readFileSync(migrationPath)).digest('hex')
  const now = new Date()

  await prisma.$executeRawUnsafe(
    `INSERT INTO "_prisma_migrations"
      ("id", "checksum", "finished_at", "migration_name", "logs", "rolled_back_at", "started_at", "applied_steps_count")
     VALUES ($1, $2, $3, $4, NULL, NULL, $5, 1)`,
    crypto.randomUUID(),
    checksum,
    now,
    migrationName,
    now,
  )

  console.log(`${migrationName} recorded as applied.`)
}

main()
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
