const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    const user = await prisma.user.findUnique({
      where: { email: 'admin@adyapan.com' },
      include: { team: true, leadingTeam: true }
    })
    console.log('User found:', user ? user.name : 'NOT FOUND')
    console.log('Team:', user?.team?.name || 'no team')
    console.log('Leading team:', user?.leadingTeam?.name || 'none')
  } catch (error) {
    console.error('Error:', error.message.substring(0, 300))
  } finally {
    await prisma.$disconnect()
  }
}

main()
