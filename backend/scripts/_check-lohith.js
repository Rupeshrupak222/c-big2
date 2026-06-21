const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()
p.user.findMany({
  where: { name: { contains: 'Lohith', mode: 'insensitive' } },
  select: { id: true, name: true, email: true, employeeId: true, role: true, teamId: true },
}).then(r => { console.log(JSON.stringify(r, null, 2)); p.$disconnect() })
