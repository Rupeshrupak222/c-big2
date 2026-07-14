/**
 * Seed existing tech team members into the database.
 * 
 * These members previously only existed as static frontend data.
 * This script creates them as real User records with role TECH/TECH_LEAD
 * so they appear in the tech leader's team members page and admin/HR portals.
 * 
 * Usage: node scripts/seed-tech-team.js
 */

const { prisma } = require('../db/prisma')
const bcrypt = require('bcryptjs')

const TECH_TEAM = [
  { name: 'Rupesh Kumar Rupak', role: 'TECH_LEAD', email: 'rupeshrupak@adyapan.com', phone: '8292244709', designation: 'Tech Team Leader', specialization: 'React, Node.js, Firebase, Supabase, Flutter', joinedAt: '2026-03-09' },
  { name: 'Vinay Kumar', role: 'TECH', email: 'vinaykumar@adyapan.com', phone: '0000000001', designation: 'Software Developer Intern', specialization: 'Adyapan.com, AdyapanSchool.com, Adyapan CRM', joinedAt: '2026-03-25' },
  { name: 'Gulshan Kumar', role: 'TECH', email: 'gushan76542@gmail.com', phone: '0000000002', designation: 'App Developer', specialization: 'Adyapan App (Android), Adyapan School App (Android)', joinedAt: '2026-03-25' },
  { name: 'Kapish Bagde', role: 'TECH', email: 'kapish@adyapan.com', phone: '0000000003', designation: 'Java Developer', specialization: 'Adyapan App (iOS), Adyapan School App (iOS)', joinedAt: '2026-02-15' },
  { name: 'Saimani', role: 'TECH', email: 'sathyamani@adyapan.com', phone: '0000000004', designation: 'Cyber Security', specialization: 'Security Features for All Projects', joinedAt: '2024-03-01' },
  { name: 'Chello Sailesh Sai', role: 'TECH', email: 'saileshsai@adyapan.com', phone: '0000000005', designation: 'Software Developer', specialization: 'Adyapan CRM, Certificates', joinedAt: '2026-03-25' },
  { name: 'Jagadeesh Babu', role: 'TECH', email: 'jagadeeshbabu@adyapan.com', phone: '0000000006', designation: 'Full Stack Developer', specialization: 'Adyapan.com, AdyapanSchool.com, Adyapan CRM', joinedAt: '2026-03-25' },
  { name: 'Poojitha Kunchala', role: 'TECH', email: 'poojitha@adyapan.com', phone: '0000000007', designation: 'Data Analyst Intern', specialization: 'Data Analysis, Tech', joinedAt: '2026-01-19' },
  { name: 'Meet Patle', role: 'TECH', email: 'meetpatle@adyapan.com', phone: '0000000008', designation: 'UI Designer', specialization: 'Adyapan.com, CRM', joinedAt: '2026-03-30' },
  { name: 'Shweta Yadav', role: 'TECH', email: 'shweta7424@gmail.com', phone: '0000000009', designation: 'AI Engineer Intern', specialization: 'Tech, AI', joinedAt: '2026-06-18' },
  { name: 'Ritesh Kumar', role: 'TECH', email: 'riteshkr7578@gmail.com', phone: '0000000010', designation: 'Full Stack Intern', specialization: 'Full Stack, Web Development', joinedAt: '2026-06-25' },
  { name: 'Rishu Kumar', role: 'TECH', email: 'rrishuraj12345678@gmail.com', phone: '0000000011', designation: 'Full Stack Intern', specialization: 'Full Stack, Web Development', joinedAt: '2026-06-25' },
]

async function main() {
  console.log('🚀 Seeding tech team members...\n')

  let created = 0
  let skipped = 0
  let techLeaderId = null

  for (const member of TECH_TEAM) {
    // Check if user already exists
    const existing = await prisma.user.findUnique({ where: { email: member.email } })
    if (existing) {
      console.log(`  ⏭  ${member.name} (${member.email}) — already exists`)
      if (existing.role === 'TECH_LEAD') techLeaderId = existing.id
      skipped++
      continue
    }

    // Create user
    const user = await prisma.user.create({
      data: {
        name: member.name,
        email: member.email,
        mobile: member.phone,
        role: member.role,
        designation: member.designation,
        specialization: member.specialization,
        joiningDate: new Date(member.joinedAt),
        isActive: true,
        passwordHash: await bcrypt.hash('Tech@123', 10),
      },
    })

    if (user.role === 'TECH_LEAD') techLeaderId = user.id
    console.log(`  ✅ Created: ${member.name} (${member.email}) — role: ${member.role}`)
    created++
  }

  // Create a Team record for the tech lead if it doesn't exist
  if (techLeaderId) {
    const existingTeam = await prisma.team.findFirst({ where: { teamLeaderId: techLeaderId } })
    if (!existingTeam) {
      const crypto = require('crypto')
      const team = await prisma.team.create({
        data: {
          id: crypto.randomUUID(),
          name: 'Tech Team',
          teamLeaderId: techLeaderId,
          updatedAt: new Date(),
        },
      })
      console.log(`\n  🏷  Created team: "${team.name}" (leader: ${techLeaderId})`)

      // Assign all TECH members to this team
      const result = await prisma.user.updateMany({
        where: { role: 'TECH', teamId: null },
        data: { teamId: team.id },
      })
      console.log(`  🔗 Assigned ${result.count} tech members to the team`)
    } else {
      console.log(`\n  🏷  Team already exists: "${existingTeam.name}"`)
      // Assign any unassigned TECH members to this team
      const result = await prisma.user.updateMany({
        where: { role: 'TECH', teamId: null },
        data: { teamId: existingTeam.id },
      })
      if (result.count > 0) {
        console.log(`  🔗 Assigned ${result.count} unassigned tech members to the team`)
      }
    }
  }

  console.log(`\n✨ Done! Created: ${created}, Skipped: ${skipped}`)
}

main()
  .catch(e => { console.error('❌ Error:', e.message); process.exit(1) })
  .finally(() => prisma.$disconnect())
