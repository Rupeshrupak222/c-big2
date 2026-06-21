const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  const checks = [
    { email: 'vidhyashree@adyapan.com', employeeId: 'ADP0322', mobile: '8217448406' },
    { email: 'joshnavireddy@adyapan.com', employeeId: 'ADP0361', mobile: '6300596703' },
  ]
  for (const c of checks) {
    const rows = await p.user.findMany({
      where: { OR: [{ email: c.email }, { employeeId: c.employeeId }, { mobile: c.mobile }] },
      select: { id: true, name: true, email: true, mobile: true, employeeId: true, role: true },
    })
    console.log(`\nLooking for ${c.employeeId}:`, JSON.stringify(rows, null, 2))
  }
}
main().catch(console.error).finally(() => p.$disconnect())
