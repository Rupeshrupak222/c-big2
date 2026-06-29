const path = require('path')

let PrismaClient
try {
  PrismaClient = require('@prisma/client').PrismaClient
} catch {
  PrismaClient = require(path.resolve(__dirname, '..', 'node_modules', '@prisma', 'client')).PrismaClient
}

require('dotenv').config({ path: path.resolve(process.cwd(), '.env') })
require('dotenv').config({ path: path.resolve(process.cwd(), '..', '.env') })

const globalForPrisma = global

const databaseUrl = (() => {
  const rawUrl = process.env.DATABASE_URL
  if (!rawUrl) return undefined

  const url = new URL(rawUrl)
  // Only add pgbouncer flag if using port 6543 (transaction mode pooler)
  // Port 5432 is session mode — pgbouncer flag breaks it
  if (url.port === '6543' && !url.searchParams.has('pgbouncer')) {
    url.searchParams.set('pgbouncer', 'true')
  }
  // If using session mode (5432), remove pgbouncer flag if accidentally present
  if (url.port === '5432') {
    url.searchParams.delete('pgbouncer')
  }
  // Allow overriding via env; default to 8 — balanced for Supabase session pooler (max 15)
  const connectionLimit = process.env.PRISMA_CONNECTION_LIMIT || '8'
  url.searchParams.set('connection_limit', connectionLimit)
  // Raise the pool timeout so requests queue rather than fail under burst load
  if (!url.searchParams.has('pool_timeout')) {
    url.searchParams.set('pool_timeout', process.env.PRISMA_POOL_TIMEOUT || '30')
  }
  return url.toString()
})()

const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma
}

module.exports = { prisma }
