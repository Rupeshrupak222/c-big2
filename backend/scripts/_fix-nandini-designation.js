const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

p.user.update({
  where: { email: 'nandini@adyapan.com' },
  data: { designation: 'HR Manager', specialization: 'HR Management' },
}).then(u => {
  console.log(`✅ Updated: ${u.name} | designation: ${u.designation}`)
  p.$disconnect()
}).catch(e => { console.error('❌', e.message); p.$disconnect() })
