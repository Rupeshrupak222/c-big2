const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  // Delete the phantom record (no employeeId, garbage mobile)
  const phantom = await p.user.findUnique({ where: { id: 'cmqm7gcxk0000e9f8yju7ndke' } })
  if (phantom) {
    console.log('Deleting phantom:', phantom.id, phantom.email)
    await p.employeeProfile.deleteMany({ where: { userId: phantom.id } })
    await p.employeeDocument.deleteMany({ where: { userId: phantom.id } })
    await p.user.delete({ where: { id: phantom.id } })
    console.log('Phantom deleted.')
  } else {
    console.log('Phantom already gone.')
  }
}
main().catch(console.error).finally(() => p.$disconnect())
