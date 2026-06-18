const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const crypto = require('crypto')
const prisma = new PrismaClient()

async function fix() {
  const u = await prisma.user.update({
    where: { mobile: '8292244709' },
    data: { employeeId: 'ADP0123', designation: 'Software developer', specialization: 'IT', joiningDate: new Date('2026-03-09') },
  })
  const existing = await prisma.employeeProfile.findUnique({ where: { userId: u.id } })
  const profileData = {
    userId: u.id, department: 'IT', dateOfBirth: new Date('2001-03-21'), gender: 'Male',
    address: 'Permanent: Jamui, Bihar | Current: Dmart shakepet',
    emergencyContactName: 'Birendra Kumar yadav / Ranju devi',
    bankName: 'Bank of Baroda', bankAccountNumber: '40218100037081', bankIfsc: 'BARB0JEMUIX',
    notes: 'Team: Team Rupesh | Type: Intern | Location: Hyderabad | Blood Group: O+',
    employmentType: 'INTERN', baseSalary: 0, updatedAt: new Date(),
  }
  if (!existing) {
    await prisma.employeeProfile.create({ data: { id: crypto.randomUUID(), ...profileData } })
  } else {
    await prisma.employeeProfile.update({ where: { userId: u.id }, data: profileData })
  }
  console.log('✅ Rupesh Kumar Rupak synced:', u.name, u.employeeId)
  await prisma.$disconnect()
}

fix().catch(console.error)
