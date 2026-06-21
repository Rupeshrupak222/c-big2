const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const { prisma } = require('../db/prisma')
const { syncFirebaseLeads } = require('../services/firebase-sync-service')

async function main() {
  console.log('Starting Firebase → Supabase leads sync...')
  const result = await syncFirebaseLeads(prisma)
  console.log('Result:', JSON.stringify(result, null, 2))
}

main()
  .catch(e => { console.error('FAILED:', e.message); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
