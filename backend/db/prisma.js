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
  // Supabase pooler (PgBouncer transaction mode) supports many concurrent
  // connections — use up to 10 so concurrent requests don't time out each other.
  // The pgbouncer=true flag tells Prisma to avoid unsupported features.
  if (!url.searchParams.has('pgbouncer')) {
    url.searchParams.set('pgbouncer', 'true')
  }
  // Allow overriding via env; default to 10 for the live server
  const connectionLimit = process.env.PRISMA_CONNECTION_LIMIT || '10'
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
