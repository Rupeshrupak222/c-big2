const path = require('path')

let PrismaClient
try {
  PrismaClient = require('@prisma/client').PrismaClient
} catch {
  PrismaClient = require(path.resolve(__dirname, '..', 'node_modules', '@prisma', 'client')).PrismaClient
}

require('dotenv').config({ path: path.resolve(process.cwd(), '..', '.env'), override: true })
require('dotenv').config({ path: path.resolve(process.cwd(), '.env'), override: true })

const globalForPrisma = global

const databaseUrl = (() => {
  const rawUrl = process.env.DATABASE_URL
  if (!rawUrl) return undefined

  const url = new URL(rawUrl)

  // In production, prefer port 6543 (transaction mode pooler) which supports many more
  // concurrent connections than port 5432 (session mode, limited to 15).
  if (process.env.NODE_ENV === 'production' && url.port === '5432' && url.hostname.includes('pooler.supabase.com')) {
    url.port = '6543'
  }

  // Transaction mode (6543) requires pgbouncer=true for Prisma compatibility
  if (url.port === '6543') {
    url.searchParams.set('pgbouncer', 'true')
    // Transaction mode doesn't support prepared statements
    url.searchParams.set('statement_cache_size', '0')
  }
  // Session mode (5432) — remove pgbouncer flag if accidentally present
  if (url.port === '5432') {
    url.searchParams.delete('pgbouncer')
  }

  // Enforce SSL for production or cloud providers (Supabase, Neon)
  if (process.env.NODE_ENV === 'production' || url.hostname.includes('supabase.com') || url.hostname.includes('neon.tech')) {
    if (!url.searchParams.has('sslmode')) {
      url.searchParams.set('sslmode', 'require')
    }
  }

  if (url.hostname.includes('neon.tech')) {
    if (!url.searchParams.has('connect_timeout')) {
      url.searchParams.set('connect_timeout', '30')
    }
  }

  // Connection limit: transaction mode can handle more
  const defaultLimit = url.port === '6543' ? '15' : '5'
  const connectionLimit = process.env.PRISMA_CONNECTION_LIMIT || defaultLimit
  url.searchParams.set('connection_limit', connectionLimit)

  // Pool timeout — queue requests rather than fail
  if (!url.searchParams.has('pool_timeout')) {
    url.searchParams.set('pool_timeout', process.env.PRISMA_POOL_TIMEOUT || '20')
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
