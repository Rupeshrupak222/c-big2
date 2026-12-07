const test = require('node:test')
const assert = require('node:assert/strict')

const {
  SOURCE_CRM_LEAD_FORM,
  LEAD_CAPTURE_COURSE_CATEGORIES,
  LEAD_CAPTURE_COURSES,
  YEAR_OF_STUDY_OPTIONS,
  PREFERRED_LANGUAGE_OPTIONS,
  getLeadAttributionCode,
  resolveEmployeeByCode,
  getLeadFormConfig,
  saveLeadFormConfig,
  resetLeadFormConfig,
  getLiveLeadCaptureOptions,
  processPublicLeadCapture,
} = require('../services/lead-capture-service')
const { getLeadGenDashboard } = require('../services/lead-gen-service')

const MOCK_DB_USERS = [
  {
    id: 'user-lg-1',
    name: 'Neha LeadGen',
    email: 'neha.lg@adyapan.test',
    role: 'SALES_MEMBER',
    employeeId: 'ADP1499',
    internCode: null,
    isTemporary: false,
    isLeadGen: true,
    isActive: true,
    designation: 'Lead Gen Executive',
    specialization: null,
    EmployeeProfile: { department: 'Lead Generation' },
    team: { id: 'team-lg', name: 'Lead Generation', teamLeader: { name: 'Ravi TL', employeeId: 'ADP1400' } },
    leadingTeam: null,
  },
  {
    id: 'user-lg-tl',
    name: 'Ravi TL',
    email: 'ravi.tl@adyapan.test',
    role: 'LEAD_GEN_TEAM_LEADER',
    employeeId: 'ADP1400',
    internCode: null,
    isTemporary: false,
    isLeadGen: true,
    isActive: true,
    designation: 'Lead Gen Team Leader',
    specialization: null,
    EmployeeProfile: { department: 'Lead Generation' },
    team: null,
    leadingTeam: { id: 'team-lg', name: 'Lead Generation' },
  },
]

function buildMockPrisma(initialLeads = [], { nativeCounselorField = true } = {}) {
  const leads = [...initialLeads]
  const activities = []
  const rawUpdates = []

  const prisma = {
    $executeRawUnsafe: async (sql, ...args) => {
      rawUpdates.push({ sql, args })
      if (String(sql).includes('UPDATE "Lead" SET "counselorCode"') && args.length >= 2) {
        const [code, id] = args
        const target = leads.find(l => l.id === id)
        if (target) target.counselorCode = code
      }
      if (String(sql).includes('UPDATE "Lead" SET "referFriends"') && args.length >= 2) {
        const [rf, id] = args
        const target = leads.find(l => l.id === id)
        if (target) target.referFriends = rf
      }
      return 1
    },
    $queryRawUnsafe: async (sql, ...args) => {
      if (String(sql).includes('SELECT "id", "counselorCode" FROM "Lead"')) {
        return leads.filter(l => args.includes(l.id)).map(l => ({ id: l.id, counselorCode: l.counselorCode || null }))
      }
      return []
    },
    user: {
      findMany: async () => MOCK_DB_USERS,
      findFirst: async ({ where } = {}) => {
        const orList = where?.OR || []
        for (const u of MOCK_DB_USERS) {
          for (const cond of orList) {
            if (cond.employeeId?.equals && u.employeeId?.toUpperCase() === String(cond.employeeId.equals).toUpperCase()) return u
            if (cond.internCode?.equals && u.internCode?.toUpperCase() === String(cond.internCode.equals).toUpperCase()) return u
            if (cond.id && u.id === cond.id) return u
            if (cond.email?.equals && u.email?.toLowerCase() === String(cond.email.equals).toLowerCase()) return u
          }
        }
        return null
      },
      findUnique: async ({ where } = {}) => MOCK_DB_USERS.find(u => u.id === where?.id) || null,
    },
    course: {
      findFirst: async () => ({ id: 'course-bioinfo', name: 'Bioinformatics' }),
    },
    internAssignment: {
      findFirst: async () => null,
    },
    lead: {
      ...(nativeCounselorField ? { fields: { counselorCode: { name: 'counselorCode' }, referFriends: { name: 'referFriends' } } } : { fields: {} }),
      findFirst: async ({ where } = {}) => {
        const or = where?.OR || []
        for (const l of leads) {
          for (const c of or) {
            if (c.mobile === l.mobile) return l
            if (c.mobile?.endsWith && String(l.mobile || '').endsWith(c.mobile.endsWith)) return l
            if (c.email?.equals && String(l.email || '').toLowerCase() === String(c.email.equals).toLowerCase()) return l
          }
        }
        return null
      },
      findMany: async () => leads.map(l => ({ ...l, courseInterested: { id: 'course-bioinfo', name: l.interestedDomains?.split(',')[0] || 'Bioinformatics' } })),
      create: async ({ data }) => {
        const record = {
          id: `lead-${leads.length + 1}`,
          name: data.name,
          email: data.email,
          personalEmail: data.personalEmail,
          mobile: data.mobile,
          whatsappNumber: data.whatsappNumber,
          collegeName: data.collegeName,
          branchDepartment: data.branchDepartment,
          yearOfStudy: data.yearOfStudy,
          interestedDomains: data.interestedDomains,
          preferredLanguages: data.preferredLanguages,
          referralCode: data.referralCode,
          counselorCode: data.counselorCode ?? null,
          referFriends: data.referFriends ?? null,
          crName: data.crName ?? null,
          crNumber: data.crNumber ?? null,
          source: data.source,
          status: data.status || 'NEW',
          assignedToId: null,
          internAssignmentId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        }
        leads.unshift(record)
        return record
      },
      update: async ({ where, data }) => {
        const idx = leads.findIndex(l => l.id === where.id)
        if (idx === -1) return null
        leads[idx] = { ...leads[idx], ...data, updatedAt: new Date() }
        return leads[idx]
      },
    },
    leadActivity: {
      create: async ({ data }) => {
        activities.push(data)
        return data
      },
    },
  }

  return { prisma, leads, activities, rawUpdates }
}

test('Course catalog includes Bioinformatics, Pharmacovigilance, Recorded brochure domains, and Google Form options', () => {
  const expectedFromBrochure = [
    'Bioinformatics',
    'Pharmacovigilance',
    'Data Science',
    'Deep Learning',
    'Data Structures',
    'Ethical Hacking with Linux',
    'Java Interviews',
    'Snowflake Zero to Hero',
    'Spring Boot',
    'SAS Programming',
    'Unix / Linux',
    'Blockchain & Bitcoin',
    'MATLAB-A',
    'Agriculture',
    'Aspen Plus 2',
    'Chemistry',
    'Petroleum Engineering',
    'SAP ABAP Basic / Advance',
    'SAP FICO',
    'SAP UI5 Fiori',
    'SAP Security',
    'Advanced Product Management',
    'Nutrition & Health Management',
    'Pediatrics',
    'Medical New',
    'Other',
  ]
  for (const domain of expectedFromBrochure) {
    assert.ok(LEAD_CAPTURE_COURSES.includes(domain), `Missing brochure domain: ${domain}`)
  }
  for (const cat of LEAD_CAPTURE_COURSE_CATEGORIES) {
    const sorted = [...cat.courses].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    assert.deepEqual(cat.courses, sorted, `Courses not alphabetical in category ${cat.id}`)
    assert.equal(new Set(cat.courses).size, cat.courses.length, `Duplicate courses in category ${cat.id}`)
  }
  assert.ok(YEAR_OF_STUDY_OPTIONS.includes('3rd Year'))
  assert.ok(PREFERRED_LANGUAGE_OPTIONS.includes('HINDI/English'))
  assert.ok(PREFERRED_LANGUAGE_OPTIONS.includes('Others'))
})

test('resolveEmployeeByCode falls back to MOCK_USERS when DB throws connection error in dev', async () => {
  const failingPrisma = {
    user: {
      findFirst: async () => {
        const err = new Error("Can't reach database server")
        err.code = 'P1001'
        throw err
      },
    },
  }
  const tl = await resolveEmployeeByCode(failingPrisma, 'LG_TL01')
  assert.equal(tl.valid, true)
  assert.equal(tl.empCode, 'LG_TL01')
  assert.equal(tl.employeeName, 'Demo Lead Gen TL')
})

test('resolveEmployeeByCode resolves employee ID and rejects promo codes', async () => {
  const { prisma } = buildMockPrisma()
  const ok = await resolveEmployeeByCode(prisma, 'adp1499')
  assert.equal(ok.valid, true)
  assert.equal(ok.empCode, 'ADP1499')
  assert.equal(ok.employeeName, 'Neha LeadGen')

  const promo = await resolveEmployeeByCode(prisma, 'ADYADI30')
  assert.equal(promo.valid, false)
})

test('processPublicLeadCapture keeps referralCode separate from counselorCode and handles duplicates', async () => {
  const { prisma, leads } = buildMockPrisma([], { nativeCounselorField: true })

  // Missing referralCode -> 400
  const missingRef = await processPublicLeadCapture(prisma, {
    studentName: 'Aarav Sharma',
    studentEmail: 'aarav@college.edu',
    personalEmail: 'aarav.personal@gmail.com',
    phoneNumber: '9876543210',
    whatsappNumber: '9876543210',
    collegeName: 'VIT Vellore',
    branchDepartment: 'Biotechnology',
    yearOfStudy: '3rd Year',
    interestedDomains: ['Bioinformatics', 'Pharmacovigilance'],
    preferredLanguage: 'HINDI/English',
    counselorCode: 'ADP1499',
  })
  assert.equal(missingRef.statusCode, 400)

  // Valid submission -> 201
  const created = await processPublicLeadCapture(prisma, {
    studentName: 'Aarav Sharma',
    studentEmail: 'aarav@college.edu',
    personalEmail: 'aarav.personal@gmail.com',
    phoneNumber: '+91 98765 43210',
    whatsappNumber: '9876543210',
    collegeName: 'VIT Vellore',
    branchDepartment: 'Biotechnology',
    yearOfStudy: '3rd Year',
    interestedDomains: ['Bioinformatics', 'Pharmacovigilance'],
    preferredLanguage: 'HINDI/English',
    referralCode: 'FRIEND50',
    counselorCode: 'ADP1499',
    crName: 'Rohan CR',
    crNumber: '9123456789',
  })

  assert.equal(created.statusCode, 201)
  assert.equal(created.body.success, true)
  assert.equal(leads.length, 1)
  assert.equal(leads[0].source, SOURCE_CRM_LEAD_FORM)
  assert.equal(leads[0].referralCode, 'FRIEND50')
  assert.equal(leads[0].counselorCode, 'ADP1499')
  assert.equal(leads[0].assignedToId, null)
  assert.equal(created.body.lead.leadGen.code, 'ADP1499')

  // Duplicate phone submission -> 200 duplicate: true, does not insert second lead
  const dup = await processPublicLeadCapture(prisma, {
    studentName: 'Aarav Sharma',
    studentEmail: 'aarav@college.edu',
    personalEmail: 'aarav.personal@gmail.com',
    phoneNumber: '9876543210',
    whatsappNumber: '9876543210',
    collegeName: 'VIT Vellore',
    branchDepartment: 'Biotechnology',
    yearOfStudy: '3rd Year',
    interestedDomains: ['Pharmacovigilance'],
    preferredLanguage: 'HINDI/English',
    referralCode: 'FRIEND50',
    counselorCode: 'ADP1499',
    crName: 'Rohan CR',
    crNumber: '9123456789',
  })
  assert.equal(dup.statusCode, 200)
  assert.equal(dup.body.duplicate, true)
  assert.equal(leads.length, 1)
})

test('getLeadAttributionCode & getLeadGenDashboard attribute via counselorCode for crm_lead_form', async () => {
  assert.equal(getLeadAttributionCode({ source: 'crm_lead_form', counselorCode: 'ADP1499', referralCode: 'ADP1400' }), 'ADP1499')
  assert.equal(getLeadAttributionCode({ source: 'crm_lead_form', counselorCode: null, referralCode: 'ADP1400' }), null)
  assert.equal(getLeadAttributionCode({ source: 'google_form', counselorCode: null, referralCode: 'ADP1499' }), 'ADP1499')

  const { prisma } = buildMockPrisma([
    {
      id: 'lead-1',
      name: 'Student A',
      mobile: '9876500001',
      email: 'a@test.com',
      source: SOURCE_CRM_LEAD_FORM,
      counselorCode: 'ADP1499',
      referralCode: 'STU_REF_99',
      interestedDomains: 'Bioinformatics',
      status: 'NEW',
      createdAt: new Date(),
    },
    {
      id: 'lead-2',
      name: 'Student B Direct',
      mobile: '9876500002',
      email: 'b@test.com',
      source: SOURCE_CRM_LEAD_FORM,
      counselorCode: null,
      referralCode: 'STU_REF_100',
      interestedDomains: 'Pharmacovigilance',
      status: 'NEW',
      createdAt: new Date(),
    },
  ], { nativeCounselorField: false })

  const dashboard = await getLeadGenDashboard(prisma, MOCK_DB_USERS[1], {})
  assert.equal(dashboard.success, true)
  assert.equal(dashboard.summary.totalLeads, 2)
  assert.equal(dashboard.summary.directFormLeads, 1)
  const neha = dashboard.members.find(m => m.employeeId === 'ADP1499')
  assert.equal(neha.todayCount, 1)
  assert.equal(neha.totalCount, 1)
})

test('processPublicLeadCapture saves custom Other domain, Others language, collegeEmail, and referFriends', async () => {
  const { prisma, leads } = buildMockPrisma([], { nativeCounselorField: true })
  const res = await processPublicLeadCapture(prisma, {
    studentName: 'Meera Nair',
    collegeEmail: 'meera@nitk.edu.in',
    personalEmail: 'meera.n@gmail.com',
    phoneNumber: '9988776655',
    whatsappNumber: '9988776655',
    collegeName: 'NITK Surathkal',
    branchDepartment: 'Biotech',
    yearOfStudy: '4th Year',
    interestedDomains: ['Other'],
    otherDomain: 'Computational Biology',
    preferredLanguage: 'Others',
    otherLanguage: 'Malayalam/English',
    referralCode: 'CAMPUS27',
    counselorCode: 'ADP1499',
    crName: 'Vikram CR',
    crNumber: '9876543219',
    referFriends: 'Kiran - 9123456780, Ananya - 9876543200',
  })

  assert.equal(res.statusCode, 201)
  assert.equal(leads[0].email, 'meera@nitk.edu.in')
  assert.equal(leads[0].interestedDomains, 'Other (Computational Biology)')
  assert.equal(leads[0].preferredLanguages, 'Others (Malayalam/English)')
  assert.equal(leads[0].referFriends, 'Kiran - 9123456780, Ananya - 9876543200')
})

test('resolveEmployeeByCode only selects valid Prisma User model fields', async () => {
  const { Prisma } = require('@prisma/client')
  const userModel = Prisma.dmmf.datamodel.models.find(m => m.name === 'User')
  const validUserFields = new Set(userModel.fields.map(f => f.name))

  let capturedSelect = null
  const schemaCheckingPrisma = {
    user: {
      findFirst: async ({ select }) => {
        capturedSelect = select
        for (const fieldName of Object.keys(select || {})) {
          assert.ok(validUserFields.has(fieldName), `Unknown Prisma User field in select: ${fieldName}`)
        }
        return MOCK_DB_USERS[0]
      },
      findMany: async () => MOCK_DB_USERS,
    },
  }

  const resolved = await resolveEmployeeByCode(schemaCheckingPrisma, 'ADP1499')
  assert.equal(resolved.valid, true)
  assert.equal(resolved.empCode, 'ADP1499')
  assert.ok(capturedSelect && !('isLeadGen' in capturedSelect))
})

test('CR Name and CR Number are mandatory by default and toggleable via LeadFormConfig', async () => {
  const { prisma, leads } = buildMockPrisma([], { nativeCounselorField: true })
  let savedRow = null
  prisma.leadFormConfig = {
    findUnique: async () => savedRow,
    upsert: async ({ create }) => {
      savedRow = { ...create }
      return savedRow
    },
  }

  const basePayload = {
    studentName: 'Karan Verma',
    collegeEmail: 'karan@college.edu',
    personalEmail: 'karan.p@gmail.com',
    phoneNumber: '9876501234',
    whatsappNumber: '9876501234',
    collegeName: 'SRM Institute',
    branchDepartment: 'CSE',
    yearOfStudy: '3rd Year',
    interestedDomains: ['AI'],
    preferredLanguage: 'HINDI/English',
    referralCode: 'STU100',
    counselorCode: 'ADP1499',
  }

  // 1. Missing CR Name -> 400
  const missingCrName = await processPublicLeadCapture(prisma, { ...basePayload, crNumber: '9876543211' })
  assert.equal(missingCrName.statusCode, 400)

  // 2. Placeholder CR Name ("NA") -> 400
  const placeholderCr = await processPublicLeadCapture(prisma, { ...basePayload, crName: 'NA', crNumber: '9876543211' })
  assert.equal(placeholderCr.statusCode, 400)

  // 3. Repeated-digit fake CR Number -> 400
  const fakeCrPhone = await processPublicLeadCapture(prisma, { ...basePayload, crName: 'Suresh CR', crNumber: '0000000000' })
  assert.equal(fakeCrPhone.statusCode, 400)

  // 4. Manager/TL saves custom config turning CR optional and adding a course
  const saved = await saveLeadFormConfig(prisma, {
    settings: {
      badgeText: 'Custom Badge',
      title: 'Adyapan Summer Program 2027',
      crMandatory: false,
      crOptionalForGrad: false,
    },
    categories: [
      { id: 'cse', label: 'Computer Science & IT', courses: ['AI', 'AI ProductOps'] },
    ],
    yearOptions: ['3rd Year', 'Pass out/Graduated'],
    languageOptions: ['HINDI/English', 'Others'],
  }, { id: 'mgr-1', name: 'Manager User', role: 'MANAGER' })

  assert.equal(saved.statusCode, 200)
  const liveOpts = await getLiveLeadCaptureOptions(prisma)
  assert.equal(liveOpts.settings.title, 'Adyapan Summer Program 2027')
  assert.equal(liveOpts.settings.crMandatory, false)
  assert.ok(liveOpts.courses.includes('AI ProductOps'))

  // 5. Submission succeeds without CR once toggled optional
  const okWithoutCr = await processPublicLeadCapture(prisma, basePayload)
  assert.equal(okWithoutCr.statusCode, 201)
  assert.equal(leads.length, 1)

  // 6. Reset restores crMandatory: true default
  const resetRes = await resetLeadFormConfig(prisma, { id: 'mgr-1', name: 'Manager User', role: 'MANAGER' })
  assert.equal(resetRes.statusCode, 200)
  const resetOpts = await getLeadFormConfig(prisma)
  assert.equal(resetOpts.settings.crMandatory, true)
})
