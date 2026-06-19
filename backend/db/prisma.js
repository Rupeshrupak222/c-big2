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
  if (!url.searchParams.has('pgbouncer')) {
    url.searchParams.set('pgbouncer', 'true')
  }
  if (!url.searchParams.has('pool_size')) {
    url.searchParams.set('pool_size', process.env.PRISMA_POOL_SIZE || '5')
  }
  if (!url.searchParams.has('connection_limit')) {
    url.searchParams.set('connection_limit', process.env.PRISMA_CONNECTION_LIMIT || '1')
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
