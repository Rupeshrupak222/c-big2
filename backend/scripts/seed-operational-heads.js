const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
const { provisionLogin } = require('../services/user-management-service')
const crypto = require('crypto')

async function seed() {
  console.log('Seeding Operational Head users for Production / Staging...')
  
  const usersToSeed = [
    {
      name: 'Joshnavi ABRSP',
      email: 'joshitamma16@gmail.com',
      mobile: '9999999991',
      password: 'JoshnaviABRSP@25#',
      role: 'OPERATIONAL_HEAD',
      department: 'Operations',
      baseSalary: 0,
    },
    {
      name: 'Vidhyashree',
      email: 'vidhyashree@adyapan.com',
      mobile: '9999999992',
      password: 'Vidhya@41',
      role: 'OPERATIONAL_HEAD',
      department: 'Operations',
      baseSalary: 0,
    }
  ]

  for (const user of usersToSeed) {
    try {
      console.log(`Creating database profile for ${user.email}...`)
      
      // Check if user already exists
      const existing = await prisma.user.findUnique({ where: { email: user.email } })
      if (existing) {
        console.log(`User ${user.email} already exists in DB. Deleting profile records for clean seed...`)
        await prisma.employeeProfile.deleteMany({ where: { userId: existing.id } })
        await prisma.user.delete({ where: { id: existing.id } })
      }

      // Create new user record
      const dbUser = await prisma.user.create({
        data: {
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          role: user.role,
          joiningDate: new Date(),
          isActive: true,
          EmployeeProfile: {
            create: {
              id: crypto.randomUUID(),
              department: user.department,
              employmentType: 'FULL_TIME',
              baseSalary: user.baseSalary,
              updatedAt: new Date(),
            }
          }
        }
      })

      console.log(`Successfully created database record for ${user.email}`)

      // Provision credentials into Supabase Auth
      console.log(`Provisioning login credentials into Supabase for ${user.email}...`)
      const login = await provisionLogin({
        email: user.email,
        password: user.password,
        role: user.role,
        employeeId: dbUser.employeeId,
        name: user.name,
        teamName: null,
      })

      if (login.authError) {
        console.error(`Supabase Auth provisioning failed for ${user.email}: ${login.authError}`)
        // Clean up database record if provisioning failed
        await prisma.employeeProfile.deleteMany({ where: { userId: dbUser.id } })
        await prisma.user.delete({ where: { id: dbUser.id } })
      } else {
        console.log(`Successfully provisioned login for ${user.email}`)
      }

    } catch (err) {
      console.error(`Error seeding user ${user.email}:`, err.message)
    }
  }

  await prisma.$disconnect()
  console.log('Finished seeding.')
}

seed()
