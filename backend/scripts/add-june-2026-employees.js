/**
 * add-june-2026-employees.js
 * Adds 10 new employees from the June 2026 onboarding batch.
 * Usage:
 *   node scripts/add-june-2026-employees.js            (dry run)
 *   node scripts/add-june-2026-employees.js --confirm  (write to DB + Supabase)
 */
const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()
const CONFIRM = process.argv.includes('--confirm')

function driveUrl(raw) {
  if (!raw) return null
  const m = raw.match(/[?&]id=([\w-]+)/) || raw.match(/\/d\/([\w-]+)/)
  if (m) return `https://drive.google.com/file/d/${m[1]}/view`
  return raw.trim()
}

// ── Employee data parsed from onboarding forms ────────────────────────────────
const EMPLOYEES = [
  {
    employeeId: 'ADP0558', name: 'Pavithra Golusu',
    mobile: '8309540896', email: 'pavithragolusu.131@gmail.com', workEmail: 'pavitra@adyapan.com',
    designation: 'HR Intern', specialization: 'HR', role: 'HR',
    joiningDate: '2026-06-14', department: 'HR',
    gender: 'Female', dob: '2004-01-30', bloodGroup: 'O+',
    address: 'Aregudem(v), Nelakondapalli(M), Khammam (Dst) Telangana 507160',
    currentAddress: 'Shakepet, Hyderabad',
    fatherName: 'Anjaneyulu Mani', employmentType: 'INTERN',
    bankName: 'UNION BANK OF INDIA', bankIfsc: 'UBIN0817376', bankBranch: 'NELAKONDAPALLI',
    bankAccount: '173710100163272',
    aadhar: driveUrl('https://drive.google.com/open?id=1I5RknGR0r42bzL2uzms07hKcMhvQs8T7'),
    photo: driveUrl('https://drive.google.com/open?id=1iQQvCvKH_edSYz2i1GCR67oPptfenavE'),
    resume: driveUrl('https://drive.google.com/open?id=1wtBnhc4GFIBKWt-wJZObZNBJG9RIiR1t'),
    offerLetter: driveUrl('https://drive.google.com/open?id=14pAtv0n0mmwOCjoZh2fsPaxPJcGPDJ-O'),
    marksheet: driveUrl('https://drive.google.com/open?id=1hzBUG_oqpLvBC6IlCBYdEOZL0U2k8HaA'),
    teamLeader: 'Sai Charan', reportingManager: 'Nandhini',
  },
  {
    employeeId: 'ADP0559', name: 'Gunna Nithisha',
    mobile: '9493234766', email: 'gunnanithisha17@gmail.com', workEmail: 'nitisha@adyapan.com',
    designation: 'HR Intern', specialization: 'HR', role: 'HR',
    joiningDate: '2026-06-15', department: 'HR',
    gender: 'Female', dob: '2002-11-05', bloodGroup: 'O+ve',
    address: 'Jagadgirigutta Hyderabad', currentAddress: 'Shaikpet Hyderabad',
    fatherName: 'Gunna Prabhakar', motherName: 'Gunna Navitha', employmentType: 'INTERN',
    bankName: 'HDFC', bankIfsc: 'HDFC0004937', bankBranch: 'Narayankhed',
    bankAccount: '50100557952979',
    aadhar: driveUrl('https://drive.google.com/open?id=1Ab1lb_RRQdDbz5HKhZnAJZNa_x6Fausc'),
    photo: driveUrl('https://drive.google.com/open?id=1Ah4U3b4EzQ1orFykxsAcS6KQotvHqDKr'),
    resume: driveUrl('https://drive.google.com/open?id=1yE2OD8tjmmDQEkpWg2nkJlVdPCRCim-d'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1n_0J6JrwlQjyB5EMpWpJXi20w7qOLB6v'),
    marksheet: driveUrl('https://drive.google.com/open?id=1wbC_-9JLvfHr9p_uPHK_tNHVI8-6qU1e'),
    teamLeader: 'Sai Charan', reportingManager: 'Nandhini',
  },
  {
    employeeId: 'ADP0322', name: 'Vidhya Shree S',
    mobile: '8217448406', email: 'v957306@gmail.com', workEmail: 'vidhyashree@adyapan.com',
    designation: 'Operations Intern', specialization: 'Operations', role: 'SALES_MEMBER',
    joiningDate: '2026-04-21', department: 'Operations',
    gender: 'Female', dob: '2004-03-26', bloodGroup: 'B+',
    address: 'Court circle, near BMTC bus stop, Hoskote, Bengaluru Rural 562114',
    currentAddress: 'Al-hamra colony, Shaikpet, Hyderabad',
    fatherName: 'Srinivasa Reddy N N', motherName: 'Nagarathna', employmentType: 'INTERN',
    bankName: 'KARNATAKA BANK', bankIfsc: 'KARB0000337', bankBranch: 'HOSKOTE',
    bankAccount: '3372500101871601',
    aadhar: driveUrl('https://drive.google.com/open?id=1c73zPE2K_6Yy89QuO29XnVPh_Nsgm_La'),
    photo: driveUrl('https://drive.google.com/open?id=1cVkY07dA5171R2o4-q0U0_Fjs8-LXH2B'),
    resume: driveUrl('https://drive.google.com/open?id=1DWS9AErRsvHwfwCvzZDy7056MmJatAvC'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1EN-EVspo95O61NqPJkkNBxmCmFYdragb'),
    marksheet: driveUrl('https://drive.google.com/open?id=15Rzi2-chpmp_dr11Jm429CrcLonisamM'),
    teamLeader: 'Mounika Y', reportingManager: 'Mounika Y',
  },
  {
    employeeId: 'ADP0361', name: 'Tamma Joshnavi',
    mobile: '6300596703', email: 'joshitamma16@gmail.com', workEmail: 'joshnavireddy@adyapan.com',
    designation: 'Operations Intern', specialization: 'Operations', role: 'SALES_MEMBER',
    joiningDate: '2026-04-26', department: 'Operations',
    gender: 'Female', dob: '2004-09-24', bloodGroup: 'B+ve',
    address: 'Do:No 1-384, Library centre, Undavalli, Guntur district, Andhra Pradesh',
    currentAddress: 'Viswas Nagar colony, Murad Nagar Kunta, Gudimalkapur, Hyderabad Telangana',
    fatherName: 'Tamma SivaReddy', motherName: 'Tamma Lakshmi Prasanna', employmentType: 'INTERN',
    bankName: 'SBI (State Bank of India)', bankIfsc: 'SBIN0021103', bankBranch: 'Undavalli',
    bankAccount: '43292511965',
    aadhar: driveUrl('https://drive.google.com/open?id=1B6GcbI17yMJQtAj6n8PDpXjuN9eCJivh'),
    photo: driveUrl('https://drive.google.com/open?id=1qD_FEGFRvXIkY8sLZRucnBfsldAhmiFP'),
    resume: driveUrl('https://drive.google.com/open?id=1G9jPYsD_W2NOBbcrpS4cWSRS_v2NqGZc'),
    offerLetter: driveUrl('https://drive.google.com/open?id=14YfdpvlWm42PMk9gIoivdArTeb5JTbrJ'),
    marksheet: driveUrl('https://drive.google.com/open?id=1LLHJJUHrxxQI7jJ10arENFgQd3ow8ma8'),
    teamLeader: 'Mounika', reportingManager: 'Mounika',
  },
  {
    employeeId: 'ADP0080', name: 'Poojitha Kunchala',
    mobile: '9392797189', email: 'kunchalapoojitha3@gmail.com', workEmail: 'poojitha@adyapan.com',
    designation: 'Data Analyst Intern', specialization: 'Tech', role: 'TECH',
    joiningDate: '2026-01-19', department: 'IT',
    gender: 'Female', dob: '2005-01-25', bloodGroup: 'O+',
    address: 'H-no. 8-46/50, Boduppal, Hyderabad', currentAddress: 'H-no. 8-46/50, Boduppal, Hyderabad',
    fatherName: 'Kunchala Kalishavali', motherName: 'Kunchala Mamatha', employmentType: 'INTERN',
    bankName: 'SBI', bankIfsc: 'SBIN0040981', bankBranch: 'Temple road branch, Uppal',
    bankAccount: '39996279693',
    aadhar: driveUrl('https://drive.google.com/open?id=1c68GKEtFU7jfuSfwQq00AVquDLAe-6vH'),
    photo: driveUrl('https://drive.google.com/open?id=1D6Y3HO6UX-am2bqHS1ERE_LbB3vPVRtZ'),
    resume: driveUrl('https://drive.google.com/open?id=1Hu9gQ8ftpJcbVFSqz-PkDKdQwNdSLDgF'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1A6xECcnGdub7HEx7lxhIay9_pLU89e3J'),
    marksheet: driveUrl('https://drive.google.com/open?id=1JyWU6-7CpcM9QP1IlLXCXPOgxQt-eeoe'),
    teamLeader: 'Rupesh Rupak', reportingManager: 'Sai Charan',
  },
  {
    employeeId: 'ADP0555', name: 'Shweta Yadav',
    mobile: '7905451214', email: 'shweta7424@gmail.com', workEmail: null,
    designation: 'AI Engineer Intern', specialization: 'Tech', role: 'TECH',
    joiningDate: '2026-06-18', department: 'IT',
    gender: 'Female', dob: '2005-07-12', bloodGroup: 'B+',
    address: 'Uttar Pradesh', currentAddress: 'Hyderabad',
    fatherName: 'Pramod Kumar Yadav', motherName: 'Poonam Yadav', employmentType: 'INTERN',
    bankName: 'Punjab National Bank', bankIfsc: 'PUNB0084500', bankBranch: 'Punjab National Bank',
    bankAccount: '0845001700188686',
    aadhar: driveUrl('https://drive.google.com/open?id=1iCS_FiL7sFXD5waPjq98rzqMZpwdZ5sF'),
    photo: driveUrl('https://drive.google.com/open?id=1gyg-y_bJCqFQfyDCnWTTFhC6U7JQzkbA'),
    resume: driveUrl('https://drive.google.com/open?id=1wFog-NZt91ZtrQw7kEygDGx1ZuwRef0A'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1ypE9MoxZD-nQbi8Epe9CwvDSt0itLDlh'),
    marksheet: driveUrl('https://drive.google.com/open?id=1W3qT8GahCQw40QinIYp2oLphiMcidSK5'),
    teamLeader: 'Rupesh Rupak', reportingManager: 'Monika',
  },
  {
    employeeId: 'ADP0142', name: 'Anumapuram Spoorthi',
    mobile: '9515766505', email: 'anumapuramspoorthi@gmail.com', workEmail: 'spoorthi@adyapan.com',
    designation: 'Community Development Intern', specialization: 'Sales', role: 'SALES_MEMBER',
    joiningDate: '2026-03-30', department: 'Sales and Marketing',
    gender: 'Female', dob: '2002-06-19', bloodGroup: 'B+ve',
    address: 'H NO-40-791-1A-4F-502, NEHRU NAGAR, Kurnool, Andhra Pradesh',
    currentAddress: 'Nivin Reddy women\'s hostel, Al Hamra colony, Shaikpet, Hyderabad',
    fatherName: 'A V Roop Kumar Reddy', motherName: 'K Srilekha', employmentType: 'INTERN',
    bankName: 'STATE BANK OF INDIA', bankIfsc: 'SBIN0007953', bankBranch: 'Eswar Nagar, Kurnool',
    bankAccount: '43875407374',
    aadhar: driveUrl('https://drive.google.com/open?id=18QyNNhgLlE3FUAlG8OVy43P6nD2wjp7W'),
    photo: driveUrl('https://drive.google.com/open?id=1bvddiB9TRw74bGs4TQJIeYb1zTGgyj-8'),
    resume: driveUrl('https://drive.google.com/open?id=1HQ-FXreEt1y-wSzWPM2H_NP9GpSeQXs9'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1A4NjXoj_bmS73TDtL-fzPOP_qh648Rxl'),
    marksheet: driveUrl('https://drive.google.com/open?id=1CoZFv-Wr85zj_-6v09KzS5vCZPiNLEOr'),
    teamLeader: 'Naveen', reportingManager: 'Sai Charan P',
  },
  {
    employeeId: 'ADP0020', name: 'Koppula Renuka',
    mobile: '9392578376', email: 'renukareddykoppula@gmail.com', workEmail: 'renuka@adyapan.com',
    designation: 'Sales Manager', specialization: 'Sales', role: 'TEAM_LEADER',
    joiningDate: '2026-01-19', department: 'Sales',
    gender: 'Female', dob: '2003-08-22', bloodGroup: 'O+',
    address: 'Telangana, Nalgonda dist, Ramachandra puram', currentAddress: 'Hyderabad',
    fatherName: 'Koppula Srishailam Reddy', motherName: 'Koppula Nagamani', employmentType: 'FULL_TIME',
    bankName: 'Bank of Baroda', bankIfsc: 'BARB0NALGON', bankBranch: 'Nalgonda',
    bankAccount: '31440100015679',
    aadhar: driveUrl('https://drive.google.com/open?id=1z-e3dbTMXtp3gIDXX3siqmKUJDWidUKa'),
    photo: driveUrl('https://drive.google.com/open?id=1PZzplM_99TToupxzWGHk_FZmqRmoZkU_'),
    resume: driveUrl('https://drive.google.com/open?id=11uL5_LYM8Sy8a5z53B6_XYyjhzb9dFX-'),
    offerLetter: driveUrl('https://drive.google.com/open?id=154tCkfAXdWavm9JIPOVZjBoz7WpPG2AC'),
    marksheet: driveUrl('https://drive.google.com/open?id=1YzqQHm1aFppAOO5_hI6ItEKXTUG8wkK5'),
    teamName: 'Team Renu_Reddy',
  },
  {
    employeeId: 'ADP0531', name: 'Aravind Madhesh Kumar',
    mobile: '9944779020', email: 'aravindmadheshkumar@gmail.com', workEmail: null,
    designation: 'Community Development Intern', specialization: 'Sales', role: 'SALES_MEMBER',
    joiningDate: '2026-06-18', department: 'Sales',
    gender: 'Male', dob: '2003-09-16', bloodGroup: 'O+Ve',
    address: '52/1, Paneer Selvam Street, Kaveripattinam-635112, Krishnagiri DT, Tamil Nadu',
    currentAddress: '52/1, Paneer Selvam Street, Kaveripattinam-635112, Tamil Nadu',
    fatherName: 'Madhesh Kumar S', motherName: 'Kavitha M', employmentType: 'INTERN',
    bankName: 'Indian Bank', bankIfsc: 'IDIB000M217', bankBranch: 'Kaveripattinam',
    bankAccount: '6893677833',
    aadhar: driveUrl('https://drive.google.com/open?id=1Ww9Kqv2skZD_7wOsqpFqdj-snjfrb1bo'),
    photo: driveUrl('https://drive.google.com/open?id=1hJ6vDb-E3594qlVQet86JWJ01K1t7CSB'),
    resume: driveUrl('https://drive.google.com/open?id=1WrjxlvWeG4jfI7cJLAudirqWK6KMNbxA'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1meBNFGZJ7N45383VVoDAS3JVrcjraQh9'),
    marksheet: driveUrl('https://drive.google.com/open?id=1SJtxIqrm82ZN9PBd3W20Bjy_pQGiWza7'),
    teamLeader: 'Emmanuel Francis', reportingManager: 'Sai Charan',
  },
  {
    employeeId: 'ADP0517', name: 'Akhil Kumar',
    mobile: '9631743687', email: 'akhil75628ku@gmail.com', workEmail: null,
    designation: 'Community Development Intern', specialization: 'Sales', role: 'SALES_MEMBER',
    joiningDate: '2026-06-15', department: 'Sales and Marketing',
    gender: 'Male', dob: '2007-04-07', bloodGroup: 'O+',
    address: 'Hariwatica chauk vasant vihar Bettiah Bihar 845438',
    currentAddress: 'Sri Rama Men\'s hostel near dmart shaikpet',
    fatherName: 'Brijesh Prasad Barnwal', motherName: 'Munni Devi', employmentType: 'INTERN',
    bankName: 'Bank of India', bankIfsc: 'BKID0004442', bankBranch: 'BETTIAH',
    bankAccount: '444211610000040',
    aadhar: driveUrl('https://drive.google.com/open?id=1OPtfDIH7b-Yw0vjkCENL9233yfGVxG5J'),
    photo: driveUrl('https://drive.google.com/open?id=1Dvd3bqdQNoV1pD72Eurhe7uXpLoEQ09k'),
    resume: driveUrl('https://drive.google.com/open?id=1WN3Ge92XLmI3Omi1egkT4GjqIBOCOa3O'),
    offerLetter: driveUrl('https://drive.google.com/open?id=1Hf1Z8MiwHaF5L_S3XoQE4-gz7kDgKl24'),
    marksheet: driveUrl('https://drive.google.com/open?id=1LhIbKQIQhppcQhbnG7ek3F2pynxE6G7V'),
    teamLeader: 'Renuka Reddy', reportingManager: 'Nandani',
  },
]

const DOC_TYPE_MAP = {
  'Aadhar Card':             'IDENTITY',
  'Passport Photo':          'IDENTITY',
  'Resume':                  'RESUME',
  'Offer Letter':            'OFFER_LETTER',
  'Last Semester Marksheet': 'EDUCATION',
}

function makePassword() {
  return `Ady@${crypto.randomBytes(5).toString('hex')}!`
}

async function upsertSupabaseUser(email, password, name, role) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return { status: 'skipped' }

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  }

  // Look up existing user
  const listRes = await fetch(
    `${supabaseUrl}/auth/v1/admin/users?email=${encodeURIComponent(email)}`,
    { headers }
  )
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())

  const body = {
    email, password, email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role },
  }
  const url = existing
    ? `${supabaseUrl}/auth/v1/admin/users/${existing.id}`
    : `${supabaseUrl}/auth/v1/admin/users`

  const res = await fetch(url, { method: existing ? 'PUT' : 'POST', headers, body: JSON.stringify(body) })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.msg || err.message || `HTTP ${res.status}`)
  }
  return { status: existing ? 'updated' : 'created' }
}

async function syncDocuments(userId, emp) {
  const docs = [
    { name: 'Aadhar Card',             url: emp.aadhar },
    { name: 'Passport Photo',          url: emp.photo },
    { name: 'Resume',                  url: emp.resume },
    { name: 'Offer Letter',            url: emp.offerLetter },
    { name: 'Last Semester Marksheet', url: emp.marksheet },
  ].filter(d => d.url)

  for (const doc of docs) {
    const existing = await prisma.employeeDocument.findFirst({
      where: { userId, name: doc.name },
    })
    const data = {
      userId, name: doc.name,
      documentType: DOC_TYPE_MAP[doc.name] || 'OTHER',
      fileUrl: doc.url, status: 'ACTIVE', updatedAt: new Date(),
    }
    if (existing) {
      await prisma.employeeDocument.update({ where: { id: existing.id }, data })
    } else {
      await prisma.employeeDocument.create({
        data: { id: crypto.randomUUID(), ...data, createdAt: new Date() },
      })
    }
  }
  return docs.length
}

async function resolveTeamId(emp) {
  // HR role doesn't need a team
  if (emp.role === 'TEAM_LEADER' || emp.role === 'HR') return null

  // Try to find by teamName first
  if (emp.teamName) {
    const team = await prisma.team.findFirst({
      where: { name: { contains: emp.teamName, mode: 'insensitive' } },
    })
    if (team) return team.id
  }

  // Find by team leader name — try partial match on first or last name
  if (emp.teamLeader) {
    const nameParts = emp.teamLeader.trim().split(/\s+/)
    for (const part of nameParts) {
      if (part.length < 3) continue
      const leader = await prisma.user.findFirst({
        where: { name: { contains: part, mode: 'insensitive' }, role: 'TEAM_LEADER' },
        include: { leadingTeam: true },
      })
      if (leader?.leadingTeam) return leader.leadingTeam.id
    }
  }

  return null
}

async function main() {
  console.log(`\n${'─'.repeat(70)}`)
  console.log(`  June 2026 Employee Import — ${CONFIRM ? 'LIVE RUN' : 'DRY RUN'}`)
  console.log(`${'─'.repeat(70)}\n`)

  const results = []

  for (const emp of EMPLOYEES) {
    const loginEmail = emp.workEmail || emp.email
    const mobile = emp.mobile.replace(/\D/g, '').slice(-10)

    // Check existing
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { employeeId: emp.employeeId },
          { mobile },
          { email: loginEmail },
        ],
      },
    })

    const teamId = await resolveTeamId(emp)
    const joiningDate = new Date(emp.joiningDate)
    const dob = emp.dob ? new Date(emp.dob) : null

    const userData = {
      name: emp.name,
      email: loginEmail,
      mobile,
      employeeId: emp.employeeId,
      designation: emp.designation,
      specialization: emp.specialization,
      joiningDate,
      role: emp.role,
      teamId,
      isActive: true,
    }

    results.push({ emp, loginEmail, mobile, existing: existing?.id, userData, teamId })

    console.log(`${existing ? '📝 UPDATE' : '✅ CREATE'}  ${emp.employeeId}  ${emp.name}`)
    console.log(`   Role: ${emp.role} | Team: ${teamId ? 'found' : emp.role === 'TEAM_LEADER' ? 'will create' : '⚠️ not found'} | Email: ${loginEmail}`)
    if (emp.teamLeader) console.log(`   Leader: ${emp.teamLeader}`)
    console.log()
  }

  if (!CONFIRM) {
    console.log('⚠️  DRY RUN complete — nothing written. Run with --confirm to apply.\n')
    return
  }

  console.log('Writing to database...\n')
  const passwords = {}

  for (const { emp, loginEmail, mobile, existing, userData, teamId } of results) {
    const password = makePassword()
    passwords[loginEmail] = password

    let userId
    if (existing) {
      await prisma.user.update({ where: { id: existing }, data: userData })
      userId = existing
      console.log(`📝 Updated: ${emp.name} (${emp.employeeId})`)
    } else {
      const user = await prisma.user.create({ data: userData })
      userId = user.id
      console.log(`✅ Created: ${emp.name} (${emp.employeeId}) → ${userId}`)
    }

    // Create team for team leaders
    if (emp.role === 'TEAM_LEADER') {
      const existingTeam = await prisma.team.findFirst({ where: { teamLeaderId: userId } })
      if (!existingTeam) {
        const team = await prisma.team.create({
          data: {
            id: crypto.randomUUID(),
            name: emp.teamName || `Team ${emp.name.split(' ').slice(-1)[0]}`,
            teamLeaderId: userId,
            updatedAt: new Date(),
          },
        })
        await prisma.user.update({ where: { id: userId }, data: { teamId: team.id } })
        console.log(`   🏷️  Team created: ${team.name}`)
      }
    }

    // Upsert employee profile
    const profileData = {
      department: emp.department || emp.specialization || 'General',
      dateOfBirth: emp.dob ? new Date(emp.dob) : null,
      gender: emp.gender || null,
      address: `Permanent: ${emp.address || ''} | Current: ${emp.currentAddress || ''}`,
      emergencyContactName: [emp.fatherName, emp.motherName].filter(Boolean).join(' / ') || null,
      bankName: emp.bankName || null,
      bankAccountNumber: emp.bankAccount || null,
      bankIfsc: emp.bankIfsc || null,
      employmentType: emp.employmentType || 'INTERN',
      notes: `Blood Group: ${emp.bloodGroup || 'N/A'} | Bank Branch: ${emp.bankBranch || ''}`,
      updatedAt: new Date(),
    }
    await prisma.employeeProfile.upsert({
      where: { userId },
      create: { id: crypto.randomUUID(), userId, ...profileData, baseSalary: 0 },
      update: profileData,
    })

    // Sync documents
    const docCount = await syncDocuments(userId, emp)
    console.log(`   📄 ${docCount} document(s) synced`)

    // Supabase Auth
    const authRole = emp.role === 'TEAM_LEADER' ? 'teamlead'
      : emp.role === 'HR' ? 'hr'
      : emp.role === 'TECH' ? 'tech'
      : 'sales_member'
    try {
      const { status } = await upsertSupabaseUser(loginEmail, password, emp.name, authRole)
      console.log(`   🔐 Supabase Auth: ${status} (${loginEmail} / ${password})`)
    } catch (err) {
      console.warn(`   ⚠️  Supabase Auth failed: ${err.message}`)
    }
    console.log()
  }

  // Print credentials summary
  console.log(`\n${'─'.repeat(70)}`)
  console.log('  LOGIN CREDENTIALS')
  console.log(`${'─'.repeat(70)}`)
  for (const [email, pwd] of Object.entries(passwords)) {
    console.log(`  ${email.padEnd(40)} ${pwd}`)
  }
  console.log(`${'─'.repeat(70)}\n`)
  console.log(`✅ Done. ${EMPLOYEES.length} employees processed.\n`)
}

main()
  .catch(err => { console.error('❌', err.message || err); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
