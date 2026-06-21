/**
 * add-rani-sharma.js — ADP0442 Rani Sharma onboarding
 */
const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

function driveUrl(raw) {
  if (!raw) return null
  const m = raw.match(/[?&]id=([\w-]+)/) || raw.match(/\/d\/([\w-]+)/)
  return m ? `https://drive.google.com/file/d/${m[1]}/view` : raw.trim()
}

const EMP = {
  employeeId:   'ADP0442',
  name:         'Rani Sharma',
  mobile:       '6283449691',
  email:        'ranisha6283@gmail.com',
  workEmail:    null,                         // no @adyapan.com given
  designation:  'Community Development Intern',
  specialization: 'Sales',
  role:         'SALES_MEMBER',
  joiningDate:  '2026-06-17',
  department:   'Sales',
  gender:       'Female',
  dob:          '2005-05-09',
  bloodGroup:   'O positive',
  address:      'New Samart Colony, Ludhiana, Punjab',
  currentAddress: 'RK Khan\'s Colony, Telangana, Hyderabad',
  fatherName:   'Neeraj Kumar',
  motherName:   'Leelawati Devi',
  employmentType: 'FULL_TIME',
  bankName:     'Kotak Mahindra Bank',
  bankIfsc:     'KKBK0003902',
  bankBranch:   'Galaxy Tower Millerganj, Ludhiana 141003',
  bankAccount:  '8948439722',
  teamLeader:   'Koppula Renuka',          // "Renuka" from onboarding
  // Documents
  aadhar:    driveUrl('https://drive.google.com/open?id=1FSsysugPofDsOlLKlOKflIwd5wgafxIn'),
  photo:     driveUrl('https://drive.google.com/open?id=1xlWUeA_7I8x7DGpgqCY6aSzGpKHrKqNm'),
  tenthCert: driveUrl('https://drive.google.com/open?id=1r5q4afYMKnRGg_doSwlxjP_xMtVK9qjC'),
  twelfthCert: driveUrl('https://drive.google.com/open?id=1I8Xz5GDpISseTZ_bPYuBzy33IQ6ScnGi'),
  resume:    driveUrl('https://drive.google.com/open?id=1GWtc9M5w0zSAwRDJCBemfHnEOHNjYGRV'),
  offerLetter: driveUrl('https://drive.google.com/open?id=1uJ4qokSXOGwbh03kxVmdJLGeQfIJCMZV'),
  marksheet: driveUrl('https://drive.google.com/open?id=1bSFE7l-7NQpG3GGkWFvb34zD5itBKwmQ'),
  certificate: driveUrl('https://drive.google.com/open?id=1uiZ7v5TjTLTdv7WVaeAYO_voUG3C-tZR'),
  linkedin:  'https://www.linkedin.com/in/rani-sharma-642911357',
}

const DOC_TYPE_MAP = {
  'Aadhar Card':             'IDENTITY',
  'Passport Photo':          'IDENTITY',
  '10th Certificate':        'EDUCATION',
  '12th Certificate':        'EDUCATION',
  'Last Semester Marksheet': 'EDUCATION',
  'Resume':                  'RESUME',
  'Offer Letter':            'OFFER_LETTER',
  'Certificate':             'EDUCATION',
}

async function syncDocs(userId) {
  const docs = [
    { name: 'Aadhar Card',             url: EMP.aadhar },
    { name: 'Passport Photo',          url: EMP.photo },
    { name: '10th Certificate',        url: EMP.tenthCert },
    { name: '12th Certificate',        url: EMP.twelfthCert },
    { name: 'Resume',                  url: EMP.resume },
    { name: 'Offer Letter',            url: EMP.offerLetter },
    { name: 'Last Semester Marksheet', url: EMP.marksheet },
    { name: 'Certificate',             url: EMP.certificate },
  ].filter(d => d.url)

  for (const doc of docs) {
    const existing = await p.employeeDocument.findFirst({ where: { userId, name: doc.name } })
    const data = { userId, name: doc.name, documentType: DOC_TYPE_MAP[doc.name] || 'OTHER',
                   fileUrl: doc.url, status: 'ACTIVE', updatedAt: new Date() }
    if (existing) await p.employeeDocument.update({ where: { id: existing.id }, data })
    else await p.employeeDocument.create({ data: { id: crypto.randomUUID(), ...data, createdAt: new Date() } })
  }
  return docs.length
}

async function upsertSupabase(email, password, name, role) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return 'skipped'
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const listRes = await fetch(`${url}/auth/v1/admin/users?email=${encodeURIComponent(email)}`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())
  const body = { email, password, email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role } }
  const res = await fetch(
    existing ? `${url}/auth/v1/admin/users/${existing.id}` : `${url}/auth/v1/admin/users`,
    { method: existing ? 'PUT' : 'POST', headers, body: JSON.stringify(body) }
  )
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message || `HTTP ${res.status}`) }
  return existing ? 'updated' : 'created'
}

async function main() {
  const loginEmail = EMP.workEmail || EMP.email
  const mobile = EMP.mobile.replace(/\D/g, '').slice(-10)

  // Find team
  const leader = await p.user.findFirst({
    where: { name: { contains: 'Renuka', mode: 'insensitive' }, role: 'TEAM_LEADER' },
    include: { leadingTeam: true },
  })
  const teamId = leader?.leadingTeam?.id || null
  console.log(`Team: ${leader?.leadingTeam?.name || '⚠️ not found'} (${teamId || 'null'})`)

  // Upsert user
  const existing = await p.user.findFirst({
    where: { OR: [{ employeeId: EMP.employeeId }, { mobile }, { email: loginEmail }] }
  })

  let userId
  const userData = {
    name: EMP.name, email: loginEmail, mobile,
    employeeId: EMP.employeeId, designation: EMP.designation,
    specialization: EMP.specialization, joiningDate: new Date(EMP.joiningDate),
    role: EMP.role, teamId, isActive: true,
  }

  if (existing) {
    await p.user.update({ where: { id: existing.id }, data: userData })
    userId = existing.id
    console.log(`📝 Updated: ${EMP.name} (${EMP.employeeId})`)
  } else {
    const u = await p.user.create({ data: userData })
    userId = u.id
    console.log(`✅ Created: ${EMP.name} (${EMP.employeeId}) → ${userId}`)
  }

  // Upsert profile
  const profileData = {
    department: EMP.department, dateOfBirth: new Date(EMP.dob), gender: EMP.gender,
    address: `Permanent: ${EMP.address} | Current: ${EMP.currentAddress}`,
    emergencyContactName: `${EMP.fatherName} / ${EMP.motherName}`,
    bankName: EMP.bankName, bankAccountNumber: EMP.bankAccount, bankIfsc: EMP.bankIfsc,
    employmentType: EMP.employmentType,
    notes: `Blood Group: ${EMP.bloodGroup} | Bank Branch: ${EMP.bankBranch} | LinkedIn: ${EMP.linkedin}`,
    updatedAt: new Date(),
  }
  await p.employeeProfile.upsert({
    where: { userId },
    create: { id: crypto.randomUUID(), userId, ...profileData, baseSalary: 0 },
    update: profileData,
  })
  console.log('✅ Profile upserted')

  // Sync documents
  const docCount = await syncDocs(userId)
  console.log(`✅ ${docCount} document(s) synced`)

  // Supabase Auth
  const password = `Ady@${crypto.randomBytes(5).toString('hex')}!`
  try {
    const status = await upsertSupabase(loginEmail, password, EMP.name, 'sales_member')
    console.log(`✅ Supabase Auth: ${status}`)
    console.log(`\n  Login: ${loginEmail}`)
    console.log(`  Password: ${password}\n`)
  } catch (err) {
    console.warn(`⚠️  Supabase Auth failed: ${err.message}`)
  }
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
